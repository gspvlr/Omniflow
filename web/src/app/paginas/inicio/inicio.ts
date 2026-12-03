import { Cabecalho } from '../../shared/cabecalho';
import { NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ApplicationRef, ChangeDetectionStrategy, Component, computed, effect, inject, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API, AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { FavoritosService, Pendencia } from '../../core/favoritos';
import { SolicitacaoResumo } from '../../core/modelos';
import { PreferenciasService } from '../../core/preferencias';
import { Atalhos } from '../../shared/atalhos';
import { formatarMoeda } from '../../shared/formatos';
import { Icone, iconeModulo, NomeIcone } from '../../shared/icone';
import { Painel } from '../../shared/painel';
import { numeroOc, numeroSc, SeloSituacao, situacoesOrdem, situacoesSolicitacao } from '../../shared/situacoes';
import { prazoDe } from '../solicitacoes/apresentacao';
import { Bloco, encaixar, GradeBlocos, linhasDe, resolver, validar } from '../../shared/grade-blocos';
import { PADRAO, PORCHAVE, Widget, WIDGETS } from './catalogo';
import { TarefaDialogo } from './tarefa-dialogo';
import { Tarefas } from './tarefas';
import { atrasada, diaDe, diaDoPrazo, Tarefa, TarefasService, TIPO } from './tarefas.service';

interface Linha {
  id: number;
  idSolicitacao: number;
  codigo: string;
  titulo: string;
  valor: number;
  campos: Record<string, string>;
}

interface Analise {
  titulo: string;
  dimensoes: { chave: string; rotulo: string }[];
  linhas: Linha[];
  filtros: { chave: string; valor: string }[];
  lista: boolean;
}

const DIMENSOES_SC = [
  { chave: 'etapa', rotulo: 'Etapa' },
  { chave: 'departamento', rotulo: 'Departamento' },
  { chave: 'filial', rotulo: 'Filial' },
  { chave: 'solicitante', rotulo: 'Solicitante' },
  { chave: 'prioridade', rotulo: 'Prioridade' },
];

const DIMENSOES_OC = [
  { chave: 'fornecedor', rotulo: 'Fornecedor' },
  { chave: 'departamento', rotulo: 'Departamento' },
  { chave: 'situacao', rotulo: 'Situação' },
];

const ORDEM_FUNIL = ['C', 'Q', 'S', 'E', 'A', 'O'];

interface OrdemResumo {
  id: number;
  numero: number;
  situacao: string;
  idSolicitacao: number;
  numeroSolicitacao: number;
  titulo: string;
  fornecedor: string;
  idSolicitante: number;
  valorTotal: number;
  dataEmissao: string;
}

const CHAVE = 'inicio.v1';
const ABERTAS = ['C', 'Q', 'S', 'E', 'A'];
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DIA = 86400000;

function iso(data: Date): string {
  return data.toLocaleDateString('sv-SE');
}

function diasAte(data: string): number {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number);
  const hoje = new Date();
  return Math.round((new Date(a, m - 1, d).getTime() - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()) / DIA);
}

@Component({
  selector: 'of-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Cabecalho, Icone, Painel, Atalhos, SeloSituacao, NgTemplateOutlet, Tarefas, TarefaDialogo],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly favoritos = inject(FavoritosService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly preferencias = inject(PreferenciasService);
  private readonly app = inject(ApplicationRef);
  private readonly rota = inject(ActivatedRoute);
  protected readonly tarefas = inject(TarefasService);

  protected readonly widgets = WIDGETS;
  protected readonly grupos = ['Números', 'Listas', 'Gráficos'] as const;
  protected readonly moeda = formatarMoeda;
  protected readonly numeroSc = numeroSc;
  protected readonly numeroOc = numeroOc;
  protected readonly info = (chave: string) => PORCHAVE.get(chave)!;
  private readonly iconesPorModulo = computed(() => new Map(this.auth.menu().flatMap(g => g.itens).map(i => [i.idModulo, i.icone])));

  protected readonly grade = new GradeBlocos(this.app, { grade: '.ini-grade', bloco: '.ini-bloco', ignorar: '.ini-bloco-menu' }, b => this.preferencias.gravar(CHAVE, b), PADRAO);
  protected readonly layout = this.grade.layout;
  protected readonly linhas = computed(() => Math.max(3, linhasDe(this.layout())));
  protected readonly podeDesfazer = this.grade.podeDesfazer;
  protected readonly escopo = signal<'minhas' | 'todas'>('todas');
  protected readonly catalogoAberto = signal(false);
  protected readonly atalhosAbertos = signal(false);
  protected readonly menuAberto = signal(false);
  protected readonly menuBloco = signal<string | null>(null);
  protected readonly arrastando = this.grade.arrastando;
  protected readonly redimensionando = this.grade.redimensionando;
  protected readonly aba = signal<'hoje' | 'tarefas'>(this.rota.snapshot.queryParamMap.get('aba') === 'tarefas' ? 'tarefas' : 'hoje');
  private readonly abaTarefas = viewChild(Tarefas);
  protected readonly analise = signal<Analise | null>(null);
  protected readonly filtroHoje = signal<'todas' | 'atrasadas' | 'pendentes' | 'feitas'>('todas');
  protected readonly tarefaAberta = signal<Tarefa | null>(null);
  protected readonly dialogoTarefa = signal(false);
  protected readonly mesCal = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly meses = MESES;
  protected readonly anos = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 3 + i);
  protected readonly tipoTarefa = (t: Tarefa) => TIPO.get(t.tipo)!;
  protected readonly atrasada = atrasada;
  protected readonly carregando = signal(true);

  private readonly solicitacoes = signal<SolicitacaoResumo[]>([]);
  private readonly ordens = signal<OrdemResumo[]>([]);
  protected readonly pendencias = signal<Pendencia[] | null>(null);
  private readonly orcamentos = signal(new Map<number, number>());

  protected readonly hoje = computed(() =>
    new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()));
  protected readonly noPainel = computed(() => new Set(this.layout().map(b => b.chave)));

  private readonly eu = computed(() => this.auth.usuario()?.id ?? 0);
  protected readonly veOutros = computed(() => this.solicitacoes().some(s => s.idSolicitante !== this.eu()));
  private readonly visiveis = computed(() => (this.escopo() === 'minhas' ? this.solicitacoes().filter(s => s.idSolicitante === this.eu()) : this.solicitacoes()));
  private readonly ordensVisiveis = computed(() => (this.escopo() === 'minhas' ? this.ordens().filter(o => o.idSolicitante === this.eu()) : this.ordens()));
  private readonly abertas = computed(() => this.visiveis().filter(s => ABERTAS.includes(s.situacao)));

  protected readonly kpiAbertas = computed(() => ({
    total: this.abertas().length,
    urgentes: this.abertas().filter(s => s.prioridade === 'URGENTE' || s.prioridade === 'ALTA').length,
  }));
  protected readonly kpiAprovacao = computed(() => {
    const lista = this.visiveis().filter(s => s.situacao === 'E');
    return { total: lista.length, valor: lista.reduce((soma, s) => soma + (s.valorEscolhido ?? 0), 0) };
  });
  protected readonly kpiAtrasadas = computed(() => {
    const lista = this.abertas().filter(s => prazoDe(s)?.atrasada);
    return { total: lista.length, pior: lista.length ? Math.max(...lista.map(s => -diasAte(s.dataNecessidade))) : 0 };
  });
  protected readonly kpiComprado = computed(() => {
    const agora = new Date();
    const mes = iso(agora).slice(0, 7);
    const anterior = iso(new Date(agora.getFullYear(), agora.getMonth() - 1, 1)).slice(0, 7);
    const validas = this.ordensVisiveis().filter(o => o.situacao !== 'X');
    const soma = (m: string) => validas.filter(o => o.dataEmissao.startsWith(m)).reduce((t, o) => t + o.valorTotal, 0);
    const total = soma(mes);
    const antes = soma(anterior);
    return { total, ordens: validas.filter(o => o.dataEmissao.startsWith(mes)).length, variacao: antes ? Math.round(((total - antes) / antes) * 100) : null };
  });
  protected readonly prazosSemana = computed(() =>
    this.abertas()
      .map(s => ({ s, dias: diasAte(s.dataNecessidade) }))
      .filter(x => x.dias <= 7)
      .sort((a, b) => a.dias - b.dias)
      .slice(0, 20));
  protected readonly ultimas = computed(() => [...this.visiveis()].sort((a, b) => b.dataCriacao.localeCompare(a.dataCriacao)).slice(0, 20));
  protected readonly ultimasOrdens = computed(() => [...this.ordensVisiveis()].sort((a, b) => b.dataEmissao.localeCompare(a.dataEmissao)).slice(0, 20));
  protected readonly listaAprovacao = computed(() => this.visiveis().filter(s => s.situacao === 'E').slice(0, 20));
  protected readonly listaAtrasadas = computed(() => this.abertas().filter(s => prazoDe(s)?.atrasada).slice(0, 20));
  protected readonly etapas = computed(() => {
    const lista = this.visiveis();
    const etapas = ORDEM_FUNIL.map(sit => ({ sit, rotulo: situacoesSolicitacao[sit]?.rotulo ?? sit, n: lista.filter(x => x.situacao === sit).length }))
      .filter(e => e.n > 0 || e.sit !== 'R');
    const maior = Math.max(1, ...etapas.map(e => e.n));
    return etapas.map(e => ({ ...e, largura: (e.n / maior) * 100 }));
  });
  protected readonly kpiTicket = computed(() => {
    const c = this.kpiComprado();
    return { valor: c.ordens ? c.total / c.ordens : 0, ordens: c.ordens };
  });
  private readonly comEconomia = computed(() =>
    this.visiveis().filter(s => s.valorEscolhido && s.maiorProposta && s.quantidadePropostas > 1 && s.maiorProposta > s.valorEscolhido));
  protected readonly kpiEconomia = computed(() => {
    const lista = this.comEconomia();
    const economia = lista.reduce((t, s) => t + (s.maiorProposta! - s.valorEscolhido!), 0);
    const base = lista.reduce((t, s) => t + s.maiorProposta!, 0);
    return { valor: economia, percentual: base ? Math.round((economia / base) * 1000) / 10 : 0, n: lista.length };
  });
  protected readonly paradas = computed(() =>
    this.abertas()
      .map(s => ({ s, dias: Math.max(0, -diasAte(s.dataEtapa ?? s.dataEnvio ?? s.dataCriacao)) }))
      .sort((a, b) => b.dias - a.dias)
      .slice(0, 20));
  protected readonly gastoDia = computed(() => {
    const agora = new Date();
    const total = new Date(agora.getFullYear(), agora.getMonth() + 1, 0).getDate();
    const somas = new Array<number>(total).fill(0);
    for (const o of this.ordensDoMes()) somas[Number(o.dataEmissao.slice(8, 10)) - 1] += o.valorTotal;
    const maior = Math.max(1, ...somas);
    return {
      total: somas.reduce((a, b) => a + b, 0),
      pico: Math.max(...somas),
      dias: somas.map((v, i) => ({ dia: i + 1, valor: v, altura: (v / maior) * 100, hoje: i + 1 === agora.getDate() })),
    };
  });
  private readonly tarefasRelevantes = computed(() => {
    const hoje = diaDe(new Date());
    return this.tarefas.lista().filter(t => {
      const dia = diaDoPrazo(t);
      return t.concluidaEm ? diaDe(new Date(t.concluidaEm)) === hoje : !!dia && dia <= hoje;
    });
  });
  protected readonly resumoHoje = computed(() => {
    const lista = this.tarefasRelevantes();
    return {
      todas: lista.length,
      atrasadas: lista.filter(t => atrasada(t)).length,
      pendentes: lista.filter(t => !t.concluidaEm && !atrasada(t)).length,
      feitas: lista.filter(t => !!t.concluidaEm).length,
    };
  });
  protected readonly tarefasHoje = computed(() => {
    const lista = this.tarefasRelevantes();
    switch (this.filtroHoje()) {
      case 'atrasadas': return lista.filter(t => atrasada(t));
      case 'pendentes': return lista.filter(t => !t.concluidaEm && !atrasada(t));
      case 'feitas': return lista.filter(t => !!t.concluidaEm);
      default: return lista;
    }
  });
  protected readonly opcoesSolicitacao = computed(() =>
    this.abertas().map(s => ({ id: s.id, rotulo: `${numeroSc(s.numero)} · ${s.titulo}` })));
  protected readonly analiseVisao = computed(() => {
    const a = this.analise();
    if (!a) return null;
    const linhas = a.linhas.filter(l => a.filtros.every(f => l.campos[f.chave] === f.valor));
    const proxima = a.dimensoes.find(d => !a.filtros.some(f => f.chave === d.chave)) ?? null;
    const total = linhas.reduce((t, l) => t + l.valor, 0);
    if (!proxima || a.lista) return { linhas, proxima, total, grupos: [] };
    const mapa = new Map<string, { valor: string; n: number; total: number }>();
    for (const l of linhas) {
      const chave = l.campos[proxima.chave] || '—';
      const g = mapa.get(chave) ?? { valor: chave, n: 0, total: 0 };
      g.n++;
      g.total += l.valor;
      mapa.set(chave, g);
    }
    const grupos = [...mapa.values()].sort((x, y) => y.total - x.total || y.n - x.n);
    const maior = Math.max(1, ...grupos.map(g => g.total || g.n));
    return { linhas, proxima, total, grupos: grupos.map(g => ({ ...g, largura: ((g.total || g.n) / maior) * 100 })) };
  });
  private readonly ordensDoMes = computed(() => {
    const mes = iso(new Date()).slice(0, 7);
    return this.ordensVisiveis().filter(o => o.situacao !== 'X' && o.dataEmissao.startsWith(mes));
  });
  protected readonly porDepartamento = computed(() => {
    const deptos = new Map(this.solicitacoes().map(s => [s.id, { id: s.idDepartamento, nome: s.departamento }]));
    const somas = new Map<number, { nome: string; total: number }>();
    for (const o of this.ordensDoMes()) {
      const d = deptos.get(o.idSolicitacao);
      if (!d) continue;
      somas.set(d.id, { nome: d.nome, total: (somas.get(d.id)?.total ?? 0) + o.valorTotal });
    }
    const lista = [...somas.entries()].map(([id, v]) => ({ id, ...v, orcamento: this.orcamentos().get(id) ?? null })).sort((a, b) => b.total - a.total).slice(0, 6);
    const maior = Math.max(1, ...lista.map(l => Math.max(l.total, l.orcamento ?? 0)));
    return lista.map(l => ({ ...l, largura: (l.total / maior) * 100, marca: l.orcamento ? (l.orcamento / maior) * 100 : null, estourou: !!l.orcamento && l.total > l.orcamento }));
  });
  protected readonly porFornecedor = computed(() => {
    const somas = new Map<string, number>();
    for (const o of this.ordensDoMes()) somas.set(o.fornecedor, (somas.get(o.fornecedor) ?? 0) + o.valorTotal);
    const lista = [...somas.entries()].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total).slice(0, 6);
    const maior = Math.max(1, ...lista.map(l => l.total));
    return lista.map(l => ({ ...l, largura: (l.total / maior) * 100 }));
  });
  protected readonly calendario = computed(() => {
    const mes = this.mesCal();
    const primeiro = new Date(mes.getFullYear(), mes.getMonth(), 1 - ((mes.getDay() + 6) % 7));
    const porDia = new Map<string, number>();
    for (const s of this.abertas()) porDia.set(s.dataNecessidade.slice(0, 10), (porDia.get(s.dataNecessidade.slice(0, 10)) ?? 0) + 1);
    const tarefasDia = new Map<string, number>();
    for (const t of this.tarefas.lista()) {
      const dia = diaDoPrazo(t);
      if (dia && !t.concluidaEm) tarefasDia.set(dia, (tarefasDia.get(dia) ?? 0) + 1);
    }
    const hoje = iso(new Date());
    return Array.from({ length: 42 }, (_, i) => {
      const data = new Date(primeiro.getFullYear(), primeiro.getMonth(), primeiro.getDate() + i);
      const chave = iso(data);
      return { chave, dia: data.getDate(), doMes: data.getMonth() === mes.getMonth(), hoje: chave === hoje, n: porDia.get(chave) ?? 0, tarefas: tarefasDia.get(chave) ?? 0, passado: chave < hoje };
    });
  });

  constructor() {
    effect(() => {
      const equipe = this.escopo() === 'todas';
      this.tarefas.carregar(equipe).catch(erro => this.avisos.erro(erro));
    });
  }

  async ngOnInit(): Promise<void> {
    this.preferencias.lerJson<Bloco[]>(CHAVE).then(salvo => {
      const layout = validar(salvo, c => PORCHAVE.get(c));
      if (layout) this.layout.set(layout);
    });
    this.favoritos.carregar().catch(() => {});
    this.favoritos.pendencias().then(p => this.pendencias.set(p)).catch(() => this.pendencias.set([]));
    firstValueFrom(this.http.get<{ id: number; orcamentoMensal: number }[]>(`${API}/inicio/orcamentos`)).then(lista => this.orcamentos.set(new Map(lista.map(d => [d.id, d.orcamentoMensal])))).catch(() => {});
    const [solicitacoes, ordens] = await Promise.allSettled([
      firstValueFrom(this.http.get<SolicitacaoResumo[]>(`${API}/solicitacoes`, { params: { todas: true } })),
      firstValueFrom(this.http.get<OrdemResumo[]>(`${API}/ordens`)),
    ]);
    if (solicitacoes.status === 'fulfilled') this.solicitacoes.set(solicitacoes.value);
    else this.avisos.erro(solicitacoes.reason);
    if (ordens.status === 'fulfilled') this.ordens.set(ordens.value);
    this.carregando.set(false);
  }

  protected trocarAba(aba: 'hoje' | 'tarefas'): void {
    this.aba.set(aba);
    this.analise.set(null);
    this.router.navigate([], { queryParams: { aba: aba === 'tarefas' ? 'tarefas' : null }, replaceUrl: true });
  }

  protected novaTarefa(): void {
    if (this.aba() === 'tarefas') {
      this.abaTarefas()?.nova();
      return;
    }
    this.tarefaAberta.set(null);
    this.dialogoTarefa.set(true);
  }

  protected abrirTarefa(t: Tarefa): void {
    this.tarefaAberta.set(t);
    this.dialogoTarefa.set(true);
  }

  protected async marcarTarefa(t: Tarefa): Promise<void> {
    try {
      await this.tarefas.concluir(t, !t.concluidaEm);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected prazoTarefa(t: Tarefa): string {
    if (!t.prazo) return '';
    const data = new Date(t.prazo);
    return iso(data) === iso(new Date()) ? data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }

  protected mudarMesCal(passo: number): void {
    this.mesCal.update(m => new Date(m.getFullYear(), m.getMonth() + passo, 1));
  }

  protected escolherMesCal(mes: number, ano: number): void {
    this.mesCal.set(new Date(ano, mes, 1));
  }

  private linhasSc(lista: SolicitacaoResumo[]): Linha[] {
    return lista.map(s => ({
      id: s.id, idSolicitacao: s.id, codigo: numeroSc(s.numero), titulo: s.titulo, valor: s.valorEscolhido ?? 0,
      campos: {
        etapa: situacoesSolicitacao[s.situacao]?.rotulo ?? s.situacao, departamento: s.departamento, filial: s.filial,
        solicitante: s.solicitante, prioridade: s.prioridade.charAt(0) + s.prioridade.slice(1).toLowerCase(),
      },
    }));
  }

  private linhasOc(lista: OrdemResumo[]): Linha[] {
    const deptos = new Map(this.solicitacoes().map(s => [s.id, s.departamento]));
    return lista.map(o => ({
      id: o.id, idSolicitacao: o.idSolicitacao, codigo: numeroOc(o.numero), titulo: `${o.fornecedor} · ${o.titulo}`, valor: o.valorTotal,
      campos: { fornecedor: o.fornecedor, departamento: deptos.get(o.idSolicitacao) ?? '—', situacao: situacoesOrdem[o.situacao]?.rotulo ?? o.situacao },
    }));
  }

  protected analisar(chave: string, valor?: string): void {
    const sc = (titulo: string, lista: SolicitacaoResumo[], filtros: { chave: string; valor: string }[] = []) =>
      this.analise.set({ titulo, dimensoes: DIMENSOES_SC, linhas: this.linhasSc(lista), filtros, lista: false });
    const oc = (titulo: string, lista: OrdemResumo[], filtros: { chave: string; valor: string }[] = []) =>
      this.analise.set({ titulo, dimensoes: DIMENSOES_OC, linhas: this.linhasOc(lista), filtros, lista: false });
    switch (chave) {
      case 'abertas': return sc('Solicitações em andamento', this.abertas());
      case 'aprovar': return sc('Em aprovação', this.visiveis().filter(s => s.situacao === 'E'));
      case 'atrasadas': return sc('Prazos vencidos', this.listaAtrasadas());
      case 'economia': return sc('Economia da cotação', this.comEconomia());
      case 'etapa': return sc('Funil por etapa', this.visiveis().filter(s => ORDEM_FUNIL.includes(s.situacao)), valor ? [{ chave: 'etapa', valor }] : []);
      case 'prazo': return sc(`Prazo em ${valor!.split('-').reverse().join('/')}`, this.abertas().filter(s => s.dataNecessidade.slice(0, 10) === valor));
      case 'mes': return oc('Gasto no mês', this.ordensDoMes());
      case 'departamento': return oc('Gasto no mês', this.ordensDoMes(), valor ? [{ chave: 'departamento', valor }] : []);
      case 'fornecedor': return oc('Gasto no mês', this.ordensDoMes(), valor ? [{ chave: 'fornecedor', valor }] : []);
      case 'dia': return oc(`Gasto em ${valor!.padStart(2, '0')}/${String(new Date().getMonth() + 1).padStart(2, '0')}`, this.ordensDoMes().filter(o => Number(o.dataEmissao.slice(8, 10)) === Number(valor)));
    }
  }

  protected mergulhar(valor: string): void {
    const proxima = this.analiseVisao()?.proxima;
    this.analise.update(a => (a && proxima ? { ...a, filtros: [...a.filtros, { chave: proxima.chave, valor }] } : a));
  }

  protected voltarPara(indice: number): void {
    this.analise.update(a => (a ? { ...a, filtros: a.filtros.slice(0, indice), lista: false } : a));
  }

  protected voltarAnalise(): void {
    const a = this.analise();
    if (!a || !a.filtros.length) this.analise.set(null);
    else this.voltarPara(a.filtros.length - 1);
  }

  protected rotuloDimensao(chave: string): string {
    return [...DIMENSOES_SC, ...DIMENSOES_OC].find(d => d.chave === chave)?.rotulo ?? chave;
  }

  protected alternarLista(): void {
    this.analise.update(a => (a ? { ...a, lista: !a.lista } : a));
  }

  protected iconeFavorito(idModulo: number): NomeIcone {
    return iconeModulo(this.iconesPorModulo().get(idModulo));
  }

  protected ir(url: string): void {
    this.router.navigateByUrl(url);
  }

  protected abrirSolicitacao(id: number): void {
    this.router.navigate(['/solicitacoes'], { queryParams: { visao: 'todas', sc: id } });
  }

  protected adicionar(w: Widget): void {
    if (this.noPainel().has(w.chave)) return;
    this.mudar([...this.layout(), encaixar(this.layout(), { chave: w.chave, largura: w.largura, altura: w.altura })]);
    this.avisos.sucesso(`“${w.titulo}” entrou no painel`);
  }

  protected remover(chave: string): void {
    this.menuBloco.set(null);
    this.mudar(resolver(this.layout().filter(b => b.chave !== chave)));
    this.avisos.info(`“${this.info(chave).titulo}” saiu do painel`, { rotulo: 'Desfazer', executar: () => this.desfazer() });
  }

  protected iniciarRedim(evento: PointerEvent, b: Bloco, modo: 'x' | 'y' | 'xy'): void {
    this.grade.iniciarRedim(evento, b, modo);
  }

  protected redimTeclado(evento: KeyboardEvent, b: Bloco): void {
    this.grade.redimTeclado(evento, b);
  }

  protected restaurar(): void {
    this.menuAberto.set(false);
    this.mudar(PADRAO);
    this.avisos.info('Painel voltou ao padrão', { rotulo: 'Desfazer', executar: () => this.desfazer() });
  }

  protected desfazer(): void {
    this.menuAberto.set(false);
    this.grade.desfazer();
  }

  protected iniciarArrasto(evento: PointerEvent, b: Bloco): void {
    this.grade.iniciarArrasto(evento, b);
  }

  protected moverTeclado(evento: KeyboardEvent, b: Bloco): void {
    this.grade.moverTeclado(evento, b);
  }

  private mudar(novo: Bloco[]): void {
    this.grade.mudar(novo);
  }
}
