import { HttpClient } from '@angular/common/http';
import { ApplicationRef, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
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
import { numeroOc, numeroSc, SeloSituacao } from '../../shared/situacoes';
import { prazoDe } from '../solicitacoes/apresentacao';
import { DepartamentosService } from '../departamentos/departamentos.service';
import { ALTURAS, Bloco, LARGURAS, linhasDe, PADRAO, PORCHAVE, validar, Widget, WIDGETS } from './catalogo';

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
const ABERTAS = ['R', 'C', 'Q', 'S', 'E', 'A'];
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
  imports: [Icone, Painel, Atalhos, SeloSituacao],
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
  private readonly departamentos = inject(DepartamentosService);
  private readonly app = inject(ApplicationRef);

  protected readonly widgets = WIDGETS;
  protected readonly grupos = ['Números', 'Listas', 'Gráficos'] as const;
  protected readonly larguras = LARGURAS;
  protected readonly alturas = ALTURAS;
  protected readonly moeda = formatarMoeda;
  protected readonly numeroSc = numeroSc;
  protected readonly numeroOc = numeroOc;
  protected readonly info = (chave: string) => PORCHAVE.get(chave)!;
  private readonly iconesPorModulo = computed(() => new Map(this.auth.menu().flatMap(g => g.itens).map(i => [i.idModulo, i.icone])));

  protected readonly layout = signal<Bloco[]>(PADRAO);
  protected readonly linhas = computed(() => Math.max(3, linhasDe(this.layout())));
  private historico: Bloco[][] = [];
  protected readonly podeDesfazer = signal(false);
  protected readonly escopo = signal<'minhas' | 'todas'>('todas');
  protected readonly catalogoAberto = signal(false);
  protected readonly atalhosAbertos = signal(false);
  protected readonly menuAberto = signal(false);
  protected readonly menuBloco = signal<string | null>(null);
  protected readonly arrastando = signal<string | null>(null);
  protected readonly carregando = signal(true);

  private readonly solicitacoes = signal<SolicitacaoResumo[]>([]);
  private readonly ordens = signal<OrdemResumo[]>([]);
  protected readonly pendencias = signal<Pendencia[] | null>(null);
  private readonly orcamentos = signal(new Map<number, number>());

  protected readonly primeiroNome = computed(() => (this.auth.usuario()?.nome ?? '').trim().split(/\s+/)[0]);
  protected readonly hoje = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  protected readonly saudacao = (() => {
    const hora = new Date().getHours();
    return hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  })();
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
      .slice(0, 8));
  protected readonly ultimas = computed(() => [...this.visiveis()].sort((a, b) => b.dataCriacao.localeCompare(a.dataCriacao)).slice(0, 8));
  protected readonly ultimasOrdens = computed(() => [...this.ordensVisiveis()].sort((a, b) => b.dataEmissao.localeCompare(a.dataEmissao)).slice(0, 8));
  protected readonly etapas = computed(() => {
    const lista = this.visiveis();
    const conta = (...s: string[]) => lista.filter(x => s.includes(x.situacao)).length;
    const etapas = [
      { rotulo: 'Rascunho', n: conta('R'), url: '/solicitacoes?visao=rascunhos' },
      { rotulo: 'Cotação', n: conta('C', 'Q'), url: '/solicitacoes?visao=andamento' },
      { rotulo: 'Escolha', n: conta('S'), url: '/solicitacoes?visao=decidir' },
      { rotulo: 'Aprovação', n: conta('E'), url: '/solicitacoes?visao=andamento' },
      { rotulo: 'Aprovada', n: conta('A'), url: '/solicitacoes?visao=andamento' },
      { rotulo: 'OC emitida', n: conta('O'), url: '/solicitacoes?visao=encerradas' },
    ];
    const maior = Math.max(1, ...etapas.map(e => e.n));
    return etapas.map(e => ({ ...e, largura: (e.n / maior) * 100 }));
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
    const agora = new Date();
    const inicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
    const primeiro = new Date(inicio.getTime() - ((inicio.getDay() + 6) % 7) * DIA);
    const porDia = new Map<string, number>();
    for (const s of this.abertas()) porDia.set(s.dataNecessidade.slice(0, 10), (porDia.get(s.dataNecessidade.slice(0, 10)) ?? 0) + 1);
    const hoje = iso(agora);
    return {
      mes: new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(agora).replace(/^./, c => c.toUpperCase()),
      dias: Array.from({ length: 42 }, (_, i) => {
        const data = new Date(primeiro.getFullYear(), primeiro.getMonth(), primeiro.getDate() + i);
        const chave = iso(data);
        return { chave, dia: data.getDate(), doMes: data.getMonth() === agora.getMonth(), hoje: chave === hoje, n: porDia.get(chave) ?? 0, passado: chave < hoje };
      }),
    };
  });

  async ngOnInit(): Promise<void> {
    this.preferencias.lerJson<Bloco[]>(CHAVE).then(salvo => {
      const layout = validar(salvo);
      if (layout) this.layout.set(layout);
    });
    this.favoritos.carregar().catch(() => {});
    this.favoritos.pendencias().then(p => this.pendencias.set(p)).catch(() => this.pendencias.set([]));
    this.departamentos.listar().then(lista => this.orcamentos.set(new Map(lista.filter(d => d.orcamentoMensal).map(d => [d.id, d.orcamentoMensal!])))).catch(() => {});
    const [solicitacoes, ordens] = await Promise.allSettled([
      firstValueFrom(this.http.get<SolicitacaoResumo[]>(`${API}/solicitacoes`)),
      firstValueFrom(this.http.get<OrdemResumo[]>(`${API}/ordens`)),
    ]);
    if (solicitacoes.status === 'fulfilled') this.solicitacoes.set(solicitacoes.value);
    else this.avisos.erro(solicitacoes.reason);
    if (ordens.status === 'fulfilled') this.ordens.set(ordens.value);
    this.carregando.set(false);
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
    this.mudar([...this.layout(), { chave: w.chave, largura: w.largura, altura: w.altura }]);
    this.avisos.sucesso(`“${w.titulo}” entrou no fim do painel`);
  }

  protected remover(chave: string): void {
    this.menuBloco.set(null);
    this.mudar(this.layout().filter(b => b.chave !== chave));
    this.avisos.info(`“${this.info(chave).titulo}” saiu do painel`, { rotulo: 'Desfazer', executar: () => this.desfazer() });
  }

  protected redimensionar(chave: string, largura: number | null, altura: number | null): void {
    this.mudar(this.layout().map(b => (b.chave === chave ? { ...b, largura: largura ?? b.largura, altura: altura ?? b.altura } : b)));
  }

  protected restaurar(): void {
    this.menuAberto.set(false);
    this.mudar(PADRAO);
    this.avisos.info('Painel voltou ao padrão', { rotulo: 'Desfazer', executar: () => this.desfazer() });
  }

  protected desfazer(): void {
    this.menuAberto.set(false);
    const anterior = this.historico.pop();
    this.podeDesfazer.set(this.historico.length > 0);
    if (!anterior) return;
    this.transicao(() => this.layout.set(anterior));
    this.preferencias.gravar(CHAVE, anterior);
  }

  protected iniciarArrasto(evento: PointerEvent, chave: string): void {
    if (evento.button !== 0) return;
    (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
    this.arrastando.set(chave);
    this.historico.push(this.layout());
    this.podeDesfazer.set(true);
  }

  protected moverArrasto(evento: PointerEvent): void {
    const chave = this.arrastando();
    if (!chave) return;
    const alvo = document.elementFromPoint(evento.clientX, evento.clientY)?.closest<HTMLElement>('[data-bloco]');
    const destino = alvo?.dataset['bloco'];
    if (!alvo || !destino || destino === chave) return;
    const caixa = alvo.getBoundingClientRect();
    const depois = evento.clientX > caixa.left + caixa.width / 2;
    const lista = this.layout().filter(b => b.chave !== chave);
    const indice = lista.findIndex(b => b.chave === destino) + (depois ? 1 : 0);
    const novo = [...lista.slice(0, indice), this.layout().find(b => b.chave === chave)!, ...lista.slice(indice)];
    if (novo.map(b => b.chave).join() === this.layout().map(b => b.chave).join()) return;
    this.transicao(() => this.layout.set(novo));
  }

  protected soltarArrasto(): void {
    if (!this.arrastando()) return;
    this.arrastando.set(null);
    this.preferencias.gravar(CHAVE, this.layout());
  }

  protected moverTeclado(evento: KeyboardEvent, chave: string): void {
    const passo = evento.key === 'ArrowLeft' || evento.key === 'ArrowUp' ? -1 : evento.key === 'ArrowRight' || evento.key === 'ArrowDown' ? 1 : 0;
    if (!passo) return;
    evento.preventDefault();
    const lista = [...this.layout()];
    const i = lista.findIndex(b => b.chave === chave);
    const j = i + passo;
    if (j < 0 || j >= lista.length) return;
    [lista[i], lista[j]] = [lista[j], lista[i]];
    this.mudar(lista);
  }

  private mudar(novo: Bloco[]): void {
    this.historico.push(this.layout());
    if (this.historico.length > 30) this.historico.shift();
    this.podeDesfazer.set(true);
    this.transicao(() => this.layout.set(novo));
    this.preferencias.gravar(CHAVE, novo);
  }

  private transicao(aplicar: () => void): void {
    if (!('startViewTransition' in document) || document.visibilityState !== 'visible' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      aplicar();
      return;
    }
    document.startViewTransition(() => {
      aplicar();
      this.app.tick();
    }).ready.catch(() => {});
  }
}
