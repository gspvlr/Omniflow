import { NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ApplicationRef, ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { PreferenciasService } from '../../core/preferencias';
import { Cabecalho } from '../../shared/cabecalho';
import { Dialogo } from '../../shared/dialogo';
import { Exportacao, Exportar } from '../../shared/exportar';
import { formatarMoeda } from '../../shared/formatos';
import { Bloco, encaixar, GradeBlocos, linhasDe, resolver, validar } from '../../shared/grade-blocos';
import { Icone, NomeIcone } from '../../shared/icone';
import { BarraFiltros, FiltroChip, FiltroOpcoes, OpcaoFiltro } from '../../shared/filtros/filtros';
import { Painel as PainelLateral } from '../../shared/painel';
import { numeroOc, numeroSc, situacoesOrdem } from '../../shared/situacoes';
import {
  ABERTAS, agrupar, aplicarFiltros, Barra, chaveMes, criadaEm, DadosPainel, Dimensao, DIMENSOES, emitida, emitidaEm, ETAPAS_TEMPO, Filtro,
  horasEntre, intervalo, LinhaPainel, media, MERGULHO, Periodo, PERIODOS, rotuloMes, soma, textoDuracao, valorDaDimensao, valorDe, variacao,
} from './calculos-painel';
import { Elemento, ELEMENTO, ELEMENTOS, GRUPOS, MODELOS, tamanhoGrafico, Visao } from './catalogo-painel';
import { Grafico } from './grafico';
import { CATEGORIAS, ConfigGrafico, configPadrao, ContextoGrafico, DimGrafico, Medida, MEDIDAS, ROTULO_DIM, TIPO, TipoGrafico, TIPOS, tituloSugerido } from './graficos-painel';

const CHAVE = 'painel.v1';

interface Preferencia {
  atual: string;
  periodo: Periodo;
  visoes: Visao[];
}

interface EdicaoGrafico {
  chave: string | null;
  cfg: ConfigGrafico;
  tituloManual: boolean;
}

interface Contexto {
  x: number;
  y: number;
  filtro: Filtro | null;
}

@Component({
  selector: 'of-painel-compras',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Cabecalho, Icone, Dialogo, PainelLateral, Exportar, NgTemplateOutlet, Grafico, BarraFiltros, FiltroChip, FiltroOpcoes],
  templateUrl: './painel.html',
  styleUrl: './painel.css',
})
export class PainelCompras implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly avisos = inject(AvisosService);
  private readonly preferencias = inject(PreferenciasService);
  private readonly router = inject(Router);
  private readonly app = inject(ApplicationRef);

  protected readonly moeda = formatarMoeda;
  protected readonly numeroSc = numeroSc;
  protected readonly numeroOc = numeroOc;
  protected readonly duracao = textoDuracao;
  protected readonly periodos = PERIODOS;
  protected readonly grupos = GRUPOS;
  protected readonly tipos = TIPOS;
  protected readonly categoriasGrafico = CATEGORIAS;
  protected readonly medidas = MEDIDAS;
  protected readonly rotuloDimGrafico = ROTULO_DIM;
  protected readonly configPadrao = configPadrao;
  protected readonly defTipo = (t: TipoGrafico) => TIPO.get(t)!;
  protected readonly graficos = signal<Record<string, ConfigGrafico>>({});
  protected readonly edicaoGrafico = signal<EdicaoGrafico | null>(null);
  protected readonly info = (chave: string): Elemento => {
    const g = this.graficos()[chave];
    if (!g) return ELEMENTO.get(chave)!;
    const t = TIPO.get(g.tipo)!;
    return { chave, titulo: g.titulo, dica: t.dica, icone: 'grafico', grupo: 'Comparação', largura: t.largura, altura: t.altura };
  };
  protected readonly rotuloDim = (d: Dimensao) => DIMENSOES.find(x => x.id === d)!.rotulo;

  protected readonly carregando = signal(true);
  protected readonly dados = signal<DadosPainel | null>(null);
  protected readonly periodo = signal<Periodo>('ano');
  protected readonly filtros = signal<Filtro[]>([]);
  protected readonly aba = signal<'painel' | 'analise'>('painel');
  protected readonly visoes = signal<Visao[]>([]);
  protected readonly atual = signal('gestao');
  protected readonly editando = signal(false);
  protected readonly catalogoAberto = signal(false);
  protected readonly menuVisao = signal(false);
  protected readonly menuBloco = signal<string | null>(null);
  protected readonly contexto = signal<Contexto | null>(null);
  protected readonly nomeando = signal<{ modo: 'nova' | 'renomear'; nome: string } | null>(null);
  protected readonly modoCascata = signal<'quantidade' | 'valor'>('quantidade');
  protected readonly analise = signal<{ filtros: Filtro[]; lista: boolean }>({ filtros: [], lista: false });
  protected readonly rastro = signal<LinhaPainel | null>(null);

  protected readonly grade = new GradeBlocos(this.app, { grade: '.pnl-grade', bloco: '.pnl-bloco', ignorar: '.pnl-bloco-menu' }, b => this.gravarBlocos(b), MODELOS[0].blocos);
  protected readonly linhasGrade = computed(() => Math.max(3, linhasDe(this.grade.layout())));
  protected readonly noPainel = computed(() => new Set(this.grade.layout().map(b => b.chave)));

  protected readonly diretoria = computed(() => !!this.dados()?.diretoria);
  protected readonly modelos = computed(() => MODELOS.filter(m => !m.diretoria || this.diretoria()));
  protected readonly visaoAtual = computed(() => this.modelos().find(m => m.id === this.atual()) ?? this.visoes().find(v => v.id === this.atual()) ?? this.modelos()[0]);
  protected readonly ehModelo = computed(() => this.modelos().some(m => m.id === this.visaoAtual().id));
  protected readonly catalogo = computed(() => ELEMENTOS.filter(e => !e.diretoria || this.diretoria()));

  protected readonly categorias = computed(() => new Map((this.dados()?.categorias ?? []).map(c => [c.id, c.nome])));
  protected readonly intervalo = computed(() => intervalo(this.periodo()));
  protected readonly rotuloPeriodo = computed(() => PERIODOS.find(p => p.id === this.periodo())!.rotulo);
  private readonly todas = computed(() => this.dados()?.solicitacoes ?? []);
  protected readonly linhas = computed(() => aplicarFiltros(this.todas(), this.filtros(), this.categorias()));
  private readonly emitidas = computed(() => this.linhas().filter(l => emitidaEm(l, this.intervalo())));
  private readonly criadas = computed(() => this.linhas().filter(l => criadaEm(l, this.intervalo())));
  protected readonly ctxGrafico = computed<ContextoGrafico>(() => {
    const filial = this.filtroDe('filial');
    return {
      linhas: this.linhas(), periodo: this.periodo(), categorias: this.categorias(), filtros: this.filtros(),
      tetoMensal: soma((this.dados()?.filiais ?? []).filter(f => !filial || f.nome === filial), f => f.orcamentoMensal ?? 0),
    };
  });
  protected readonly filtroDe = (dim: Dimensao) => this.filtros().find(f => f.dim === dim)?.valor ?? null;
  protected readonly dimsFiltro: { id: Dimensao; rotulo: string; icone: NomeIcone; dica: string; padrao: boolean }[] = [
    { id: 'filial', rotulo: 'Filial', icone: 'predio', dica: 'Filial que comprou', padrao: true },
    { id: 'departamento', rotulo: 'Departamento', icone: 'camadas', dica: 'Área que pediu', padrao: true },
    { id: 'categoria', rotulo: 'Categoria', icone: 'etiqueta', dica: 'Tipo do item comprado', padrao: true },
    { id: 'fornecedor', rotulo: 'Fornecedor', icone: 'caminhao', dica: 'Quem recebeu a OC', padrao: true },
    { id: 'comprador', rotulo: 'Comprador', icone: 'usuario', dica: 'Quem conduziu a compra', padrao: false },
    { id: 'solicitante', rotulo: 'Solicitante', icone: 'usuarios', dica: 'Quem pediu', padrao: false },
    { id: 'etapa', rotulo: 'Etapa', icone: 'funil', dica: 'Em que ponto do fluxo está', padrao: false },
  ];
  protected readonly opcoesFiltro = computed(() => {
    const r = {} as Record<Dimensao, OpcaoFiltro[]>;
    for (const d of this.dimsFiltro) {
      r[d.id] = [...new Set(this.todas().map(l => valorDaDimensao(l, d.id, this.categorias())))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(v => ({ id: v, texto: v }));
    }
    return r;
  });

  protected readonly kpiGasto = computed(() => {
    const total = soma(this.emitidas(), l => l.valorOrdem ?? 0);
    const antes = soma(this.linhas().filter(l => emitidaEm(l, this.intervalo().antes)), l => l.valorOrdem ?? 0);
    return { total, n: this.emitidas().length, variacao: variacao(total, antes) };
  });

  protected readonly kpiOrcamento = computed(() => {
    const filial = this.filtroDe('filial');
    const filiais = (this.dados()?.filiais ?? []).filter(f => !filial || f.nome === filial);
    const teto = soma(filiais, f => f.orcamentoMensal ?? 0) * this.intervalo().meses;
    const gasto = this.kpiGasto().total;
    return { teto, uso: teto ? Math.round((gasto / teto) * 1000) / 10 : null, saldo: teto - gasto };
  });

  protected readonly kpiEconomia = computed(() => {
    const lista = this.emitidas().filter(l => l.quantidadePropostas > 1 && l.mediaPropostas && l.valorEscolhido && l.mediaPropostas > l.valorEscolhido);
    const valor = soma(lista, l => l.mediaPropostas! - l.valorEscolhido!);
    const base = soma(lista, l => l.mediaPropostas!);
    return { valor, percentual: base ? Math.round((valor / base) * 1000) / 10 : 0, n: lista.length };
  });

  protected readonly kpiTicket = computed(() => (this.kpiGasto().n ? this.kpiGasto().total / this.kpiGasto().n : 0));

  protected readonly kpiLeadtime = computed(() => {
    const h = media(this.emitidas().map(l => horasEntre(l.dataEnvio, l.dataEmissao)).filter((x): x is number => x !== null));
    const antes = media(this.linhas().filter(l => emitidaEm(l, this.intervalo().antes)).map(l => horasEntre(l.dataEnvio, l.dataEmissao)).filter((x): x is number => x !== null));
    return { horas: h, antes };
  });

  private readonly decididas = computed(() => this.linhas().filter(l => l.dataDecisao && criadaEm({ ...l, dataCriacao: l.dataDecisao }, this.intervalo())));

  protected readonly kpiAprovacao = computed(() => media(this.decididas().map(l => horasEntre(l.dataEnvioAprovacao, l.dataDecisao)).filter((x): x is number => x !== null)));

  protected readonly kpiReprovacao = computed(() => {
    const total = this.decididas().length;
    const reprovadas = this.decididas().filter(l => l.situacao === 'X' || l.reprovacoes > 0).length;
    return { total, reprovadas, taxa: total ? Math.round((reprovadas / total) * 1000) / 10 : 0 };
  });

  private readonly emAndamento = computed(() => this.linhas().filter(l => ABERTAS.includes(l.situacao)));
  protected readonly kpiAbertas = computed(() => ({ n: this.emAndamento().length, valor: soma(this.emAndamento(), l => l.valorEscolhido ?? 0) }));

  private readonly aReceber = computed(() => this.linhas().filter(l => emitida(l) && l.situacaoOrdem !== 'R'));
  protected readonly kpiReceber = computed(() => ({ n: this.aReceber().length, valor: soma(this.aReceber(), l => l.valorOrdem ?? 0) }));

  protected readonly porDepartamento = computed<Barra[]>(() => {
    const barras = agrupar(this.emitidas(), l => l.departamento, l => l.valorOrdem ?? 0, 10);
    const orc = new Map((this.dados()?.departamentos ?? []).map(d => [d.nome, d.orcamentoMensal]));
    const meses = this.intervalo().meses;
    const maior = Math.max(1, ...barras.map(b => Math.max(b.valor, (orc.get(b.nome) ?? 0) * meses)));
    return barras.map(b => {
      const meta = orc.get(b.nome) ? orc.get(b.nome)! * meses : null;
      return { ...b, meta, largura: (b.valor / maior) * 100, marca: meta ? (meta / maior) * 100 : null, estourou: !!meta && b.valor > meta };
    });
  });

  protected readonly porFilial = computed(() => {
    const i = this.intervalo();
    const linhas = this.linhas();
    return (this.dados()?.filiais ?? []).map(f => {
      const da = linhas.filter(l => l.filial === f.nome);
      const gasto = soma(da.filter(l => emitidaEm(l, i)), l => l.valorOrdem ?? 0);
      const passado = soma(da.filter(l => emitidaEm(l, i.anoPassado)), l => l.valorOrdem ?? 0);
      const teto = (f.orcamentoMensal ?? 0) * i.meses;
      return { nome: f.nome, gasto, passado, variacao: variacao(gasto, passado), teto, uso: teto ? Math.round((gasto / teto) * 1000) / 10 : null, ocs: da.filter(l => emitidaEm(l, i)).length };
    }).sort((a, b) => b.gasto - a.gasto);
  });

  protected readonly porCategoria = computed<Barra[]>(() => {
    const ids = new Set(this.emitidas().map(l => l.id));
    const somas = new Map<string, { valor: number; n: number }>();
    for (const it of this.dados()?.itens ?? []) {
      if (!ids.has(it.idSolicitacao)) continue;
      const nome = (it.idCategoria && this.categorias().get(it.idCategoria)) || 'Sem categoria';
      const g = somas.get(nome) ?? { valor: 0, n: 0 };
      g.valor += it.valor;
      g.n++;
      somas.set(nome, g);
    }
    const lista = [...somas.entries()].map(([nome, g]) => ({ nome, ...g })).sort((a, b) => b.valor - a.valor);
    const maior = Math.max(1, ...lista.map(g => g.valor));
    const total = soma(lista, g => g.valor) || 1;
    return lista.map(g => ({ ...g, largura: (g.valor / maior) * 100, meta: Math.round((g.valor / total) * 1000) / 10 }));
  });

  protected readonly porFornecedor = computed(() => agrupar(this.emitidas(), l => l.fornecedor ?? 'Sem OC', l => l.valorOrdem ?? 0, 8));

  protected readonly porComprador = computed(() => {
    const mapa = new Map<string, LinhaPainel[]>();
    for (const l of this.emitidas()) {
      const k = l.comprador ?? 'Sem comprador';
      mapa.set(k, [...(mapa.get(k) ?? []), l]);
    }
    return [...mapa.entries()].map(([nome, ls]) => ({
      nome, ocs: ls.length, valor: soma(ls, l => l.valorOrdem ?? 0),
      economia: soma(ls.filter(l => l.mediaPropostas && l.valorEscolhido && l.mediaPropostas > l.valorEscolhido), l => l.mediaPropostas! - l.valorEscolhido!),
      dias: media(ls.map(l => horasEntre(l.dataAssumida, l.dataEmissao)).filter((x): x is number => x !== null)),
    })).sort((a, b) => b.valor - a.valor);
  });

  protected readonly tendencia = computed(() => {
    const fim = new Date(this.intervalo().fim.getFullYear(), this.intervalo().fim.getMonth() - 1, 1);
    const meses = Array.from({ length: 12 }, (_, i) => new Date(fim.getFullYear(), fim.getMonth() - 11 + i, 1).toLocaleDateString('sv-SE').slice(0, 7));
    const somas = new Map<string, number>();
    for (const l of this.linhas()) if (emitida(l) && l.dataEmissao) somas.set(chaveMes(l.dataEmissao), (somas.get(chaveMes(l.dataEmissao)) ?? 0) + (l.valorOrdem ?? 0));
    const anterior = (m: string) => `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`;
    const colunas = meses.map(m => ({ mes: m, rotulo: rotuloMes(m), atual: somas.get(m) ?? 0, passado: somas.get(anterior(m)) ?? 0 }));
    const maior = Math.max(1, ...colunas.flatMap(c => [c.atual, c.passado]));
    return {
      colunas: colunas.map(c => ({ ...c, alturaAtual: (c.atual / maior) * 100, alturaPassado: (c.passado / maior) * 100 })),
      total: soma(colunas, c => c.atual), totalPassado: soma(colunas, c => c.passado),
    };
  });

  protected readonly tempos = computed(() => {
    const base = this.criadas();
    const lista = ETAPAS_TEMPO.map(e => ({
      rotulo: e.rotulo,
      horas: media(base.map(l => horasEntre(l[e.de] as string | null, l[e.ate] as string | null)).filter((x): x is number => x !== null)),
    }));
    const maior = Math.max(1, ...lista.map(e => e.horas ?? 0));
    const total = soma(lista, e => e.horas ?? 0);
    return { lista: lista.map(e => ({ ...e, largura: ((e.horas ?? 0) / maior) * 100, gargalo: e.horas === maior })), total };
  });

  protected readonly cascata = computed(() => {
    const base = this.criadas();
    const valor = this.modoCascata() === 'valor';
    const medir = (ls: LinhaPainel[]) => (valor ? soma(ls, l => valorDe(l) || l.maiorProposta || 0) : ls.length);
    const canceladas = base.filter(l => l.situacao === 'K' && !emitida(l));
    const reprovadas = base.filter(l => l.situacao === 'X');
    const andamento = base.filter(l => ABERTAS.includes(l.situacao));
    const compradas = base.filter(l => emitida(l));
    const recebidas = compradas.filter(l => l.situacaoOrdem === 'R');
    const total = medir(base);
    const passos = [
      { rotulo: 'Solicitado', valor: total, tipo: 'total' as const },
      { rotulo: 'Cancelado', valor: -medir(canceladas), tipo: 'queda' as const },
      { rotulo: 'Reprovado', valor: -medir(reprovadas), tipo: 'queda' as const },
      { rotulo: 'Em andamento', valor: -medir(andamento), tipo: 'queda' as const },
      { rotulo: 'Comprado', valor: medir(compradas), tipo: 'total' as const },
      { rotulo: 'A receber', valor: -medir(compradas.filter(l => l.situacaoOrdem !== 'R')), tipo: 'queda' as const },
      { rotulo: 'Recebido', valor: medir(recebidas), tipo: 'final' as const },
    ];
    const maior = Math.max(1, total, medir(compradas));
    let nivel = 0;
    return passos.map(p => {
      const topo = p.tipo === 'queda' ? nivel : p.valor;
      const fundo = p.tipo === 'queda' ? nivel + p.valor : 0;
      nivel = p.tipo === 'queda' ? nivel + p.valor : p.valor;
      return { ...p, base: (fundo / maior) * 100, altura: (Math.abs(topo - fundo) / maior) * 100, pct: total ? Math.round((Math.abs(p.valor) / total) * 100) : 0 };
    });
  });

  protected readonly funil = computed(() => agrupar(this.emAndamento(), l => valorDaDimensao(l, 'etapa', this.categorias()), () => 1, 8));

  protected readonly paradas = computed(() =>
    this.emAndamento()
      .map(l => ({ l, dias: Math.floor((Date.now() - new Date(l.dataEtapa ?? l.dataEnvio ?? l.dataCriacao).getTime()) / 86400000) }))
      .sort((a, b) => b.dias - a.dias)
      .slice(0, 20));

  protected readonly maiores = computed(() => [...this.emitidas()].sort((a, b) => (b.valorOrdem ?? 0) - (a.valorOrdem ?? 0)).slice(0, 20));

  protected readonly analiseLinhas = computed(() => {
    const i = this.intervalo();
    const base = this.todas().filter(l => criadaEm(l, i) || emitidaEm(l, i));
    return aplicarFiltros(base, this.analise().filtros, this.categorias());
  });

  protected readonly analiseVisao = computed(() => {
    const a = this.analise();
    const linhas = this.analiseLinhas();
    const proxima = MERGULHO.find(d => !a.filtros.some(f => f.dim === d)) ?? null;
    const total = soma(linhas, valorDe);
    if (!proxima || a.lista) return { linhas, proxima, total, grupos: [] as Barra[] };
    return { linhas, proxima, total, grupos: agrupar(linhas, l => valorDaDimensao(l, proxima, this.categorias()), valorDe, 50) };
  });

  protected readonly exportacao = (): Exportacao => ({
    nome: 'analise-compras',
    titulo: 'Análise de compras',
    cabecalhos: ['SC', 'Título', 'Filial', 'Departamento', 'Solicitante', 'Etapa', 'OC', 'Fornecedor', 'Valor (R$)', 'Recebida em'],
    linhas: this.analiseLinhas().map(l => [
      numeroSc(l.numero), l.titulo, l.filial, l.departamento, l.solicitante, valorDaDimensao(l, 'etapa', this.categorias()),
      l.numeroOrdem ? numeroOc(l.numeroOrdem) : '', l.fornecedor ?? '', valorDe(l), l.dataRecebimento ? new Date(l.dataRecebimento).toLocaleDateString('pt-BR') : '',
    ]),
  });

  protected readonly passosRastro = computed(() => {
    const l = this.rastro();
    if (!l) return [];
    const passos = [
      { rotulo: 'Solicitação criada', quando: l.dataCriacao, quem: l.solicitante },
      { rotulo: 'Enviada para compras', quando: l.dataEnvio, quem: l.solicitante },
      { rotulo: 'Assumida pelo comprador', quando: l.dataAssumida, quem: l.comprador },
      { rotulo: `Propostas enviadas (${l.quantidadePropostas})`, quando: l.dataPropostas, quem: l.comprador },
      { rotulo: 'Enviada para aprovação', quando: l.dataEnvioAprovacao, quem: l.solicitante },
      { rotulo: l.situacao === 'X' ? 'Reprovada' : 'Aprovada', quando: l.dataDecisao, quem: null },
      { rotulo: l.numeroOrdem ? `${numeroOc(l.numeroOrdem)} emitida` : 'OC emitida', quando: l.dataEmissao, quem: l.fornecedor },
      { rotulo: 'Recebida', quando: l.dataRecebimento, quem: null },
    ];
    return passos.map((p, i) => {
      const anterior = passos.slice(0, i).reverse().find(x => x.quando)?.quando ?? null;
      return { ...p, desde: p.quando ? horasEntre(anterior, p.quando) : null };
    });
  });

  async ngOnInit(): Promise<void> {
    const [salvo] = await Promise.all([this.preferencias.lerJson<Preferencia>(CHAVE).catch(() => null), this.carregar()]);
    if (salvo) {
      this.periodo.set(PERIODOS.some(p => p.id === salvo.periodo) ? salvo.periodo : 'ano');
      this.visoes.set((salvo.visoes ?? []).map(v => ({
        ...v,
        blocos: validar(v.blocos, c => (c.startsWith('g-') ? tamanhoGrafico(v.graficos?.[c]) : this.catalogo().some(e => e.chave === c) ? ELEMENTO.get(c) : undefined)) ?? [],
      })));
      this.atual.set(salvo.atual ?? 'gestao');
    }
    this.graficos.set(this.visaoAtual().graficos ?? {});
    this.grade.layout.set(this.visaoAtual().blocos);
  }

  private async carregar(): Promise<void> {
    this.carregando.set(true);
    try {
      const hoje = new Date();
      const desde = new Date(hoje.getFullYear() - 2, hoje.getMonth(), 1).toLocaleDateString('sv-SE');
      this.dados.set(await firstValueFrom(this.http.get<DadosPainel>(`${API}/painel`, { params: { desde } })));
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  private salvar(): void {
    this.preferencias.gravar(CHAVE, { atual: this.atual(), periodo: this.periodo(), visoes: this.visoes() } satisfies Preferencia);
  }

  private gravarBlocos(blocos: Bloco[]): void {
    if (this.ehModelo()) return;
    this.visoes.update(l => l.map(v => (v.id === this.atual() ? { ...v, blocos, graficos: this.graficos() } : v)));
    this.salvar();
  }

  protected escolherPeriodo(p: Periodo): void {
    this.periodo.set(p);
    this.salvar();
  }

  protected escolherVisao(id: string): void {
    this.menuVisao.set(false);
    this.editando.set(false);
    this.atual.set(id);
    this.grade.limparHistorico();
    this.grade.animar(() => {
      this.graficos.set(this.visaoAtual().graficos ?? {});
      this.grade.layout.set(this.visaoAtual().blocos);
    });
    this.salvar();
  }

  protected personalizar(): void {
    if (this.ehModelo()) {
      this.nomeando.set({ modo: 'nova', nome: `Minha visão de ${this.visaoAtual().nome}` });
      return;
    }
    this.editando.set(true);
  }

  protected concluir(): void {
    this.editando.set(false);
    this.catalogoAberto.set(false);
    this.menuBloco.set(null);
  }

  protected confirmarNome(): void {
    const n = this.nomeando();
    const nome = n?.nome.trim();
    if (!n || !nome) return;
    if (n.modo === 'renomear') {
      this.visoes.update(l => l.map(v => (v.id === this.atual() ? { ...v, nome } : v)));
    } else {
      const atual = this.visaoAtual();
      const nova: Visao = { id: `v${Date.now()}`, nome, blocos: this.grade.layout(), graficos: this.graficos(), origem: this.ehModelo() ? atual.id : atual.origem };
      this.visoes.update(l => [...l, nova]);
      this.atual.set(nova.id);
      this.editando.set(true);
    }
    this.nomeando.set(null);
    this.salvar();
  }

  protected renomear(): void {
    this.menuVisao.set(false);
    this.nomeando.set({ modo: 'renomear', nome: this.visaoAtual().nome });
  }

  protected excluirVisao(): void {
    this.menuVisao.set(false);
    const removida = this.visaoAtual();
    const posicao = this.visoes().findIndex(v => v.id === removida.id);
    this.visoes.update(l => l.filter(v => v.id !== removida.id));
    this.escolherVisao(removida.origem && this.modelos().some(m => m.id === removida.origem) ? removida.origem : 'gestao');
    this.avisos.info(`Visão “${removida.nome}” excluída`, {
      rotulo: 'Desfazer',
      executar: () => {
        this.visoes.update(l => [...l.slice(0, posicao), removida, ...l.slice(posicao)]);
        this.escolherVisao(removida.id);
      },
    });
  }

  protected restaurar(): void {
    const modelo = MODELOS.find(m => m.id === (this.visaoAtual().origem ?? 'gestao')) ?? MODELOS[0];
    this.graficos.update(g => ({ ...g, ...modelo.graficos }));
    this.grade.mudar(modelo.blocos);
    this.avisos.info(`Voltou ao modelo ${modelo.nome}`, { rotulo: 'Desfazer', executar: () => this.grade.desfazer() });
  }

  protected adicionar(e: Elemento): void {
    if (this.noPainel().has(e.chave)) return;
    const l = this.grade.layout();
    this.grade.mudar([...l, encaixar(l, { chave: e.chave, largura: e.largura, altura: e.altura })]);
    this.avisos.sucesso(`“${e.titulo}” entrou no painel`);
  }

  protected novoGrafico(tipo: TipoGrafico): void {
    this.edicaoGrafico.set({ chave: null, cfg: configPadrao(tipo), tituloManual: false });
  }

  protected editarGrafico(chave: string): void {
    this.menuBloco.set(null);
    const cfg = this.graficos()[chave];
    if (cfg) this.edicaoGrafico.set({ chave, cfg: { ...cfg }, tituloManual: cfg.titulo !== tituloSugerido(cfg.tipo, cfg.medida, cfg.dim) });
  }

  protected mudarGrafico(mudanca: Partial<ConfigGrafico>): void {
    this.edicaoGrafico.update(e => {
      if (!e) return e;
      let cfg = { ...e.cfg, ...mudanca };
      if (mudanca.tipo) {
        const t = TIPO.get(mudanca.tipo)!;
        cfg = { ...cfg, medida: t.medidas?.includes(cfg.medida) ? cfg.medida : t.pad.medida, dim: t.dims ? (cfg.dim && t.dims.includes(cfg.dim) ? cfg.dim : t.pad.dim) : t.pad.dim };
      }
      const tituloManual = mudanca.titulo !== undefined ? !!mudanca.titulo.trim() : e.tituloManual;
      if (!tituloManual) cfg.titulo = tituloSugerido(cfg.tipo, cfg.medida, cfg.dim);
      return { ...e, cfg, tituloManual };
    });
  }

  protected medidasDe(tipo: TipoGrafico): Medida[] {
    return TIPO.get(tipo)!.medidas ?? [];
  }

  protected dimsDe(tipo: TipoGrafico): DimGrafico[] {
    return TIPO.get(tipo)!.dims ?? [];
  }

  protected confirmarGrafico(): void {
    const e = this.edicaoGrafico();
    if (!e) return;
    const cfg = { ...e.cfg, titulo: e.cfg.titulo.trim() || tituloSugerido(e.cfg.tipo, e.cfg.medida, e.cfg.dim) };
    const chave = e.chave ?? `g-${Date.now().toString(36)}`;
    this.graficos.update(g => ({ ...g, [chave]: cfg }));
    if (e.chave) {
      this.gravarBlocos(this.grade.layout());
    } else {
      const t = TIPO.get(cfg.tipo)!;
      const l = this.grade.layout();
      this.grade.mudar([...l, encaixar(l, { chave, largura: t.largura, altura: t.altura })]);
      this.catalogoAberto.set(false);
      this.avisos.sucesso(`“${cfg.titulo}” entrou no painel`);
    }
    this.edicaoGrafico.set(null);
  }

  protected menuGrafico(e: { evento: MouseEvent; filtro: Filtro | null }): void {
    if (this.editando()) return;
    this.contexto.set({ x: Math.min(e.evento.clientX, innerWidth - 260), y: Math.min(e.evento.clientY, innerHeight - 120), filtro: e.filtro });
  }

  protected remover(chave: string): void {
    this.menuBloco.set(null);
    this.grade.mudar(resolver(this.grade.layout().filter(b => b.chave !== chave)));
    this.avisos.info(`“${this.info(chave).titulo}” saiu do painel`, { rotulo: 'Desfazer', executar: () => this.grade.desfazer() });
  }

  protected redimensionar(b: Bloco, largura: number, altura: number): void {
    this.menuBloco.set(null);
    this.grade.mudar(resolver(this.grade.layout(), { ...b, largura: Math.min(largura, 12), altura, x: Math.min(b.x, 12 - Math.min(largura, 12)) }));
  }

  protected filtrar(dim: Dimensao, valor: string): void {
    if (this.editando()) return;
    this.filtros.update(l => (l.some(f => f.dim === dim && f.valor === valor) ? l.filter(f => f.dim !== dim) : [...l.filter(f => f.dim !== dim), { dim, valor }]));
  }

  protected escolherFiltro(dim: Dimensao, marcados: string[]): void {
    const atual = this.filtroDe(dim);
    const valor = marcados.find(m => m !== atual) ?? null;
    this.filtros.update(l => (valor ? [...l.filter(f => f.dim !== dim), { dim, valor }] : l.filter(f => f.dim !== dim)));
  }

  protected tirarFiltro(dim: Dimensao): void {
    this.filtros.update(l => l.filter(f => f.dim !== dim));
  }

  protected ativo(dim: Dimensao, valor: string): boolean {
    return this.filtros().some(f => f.dim === dim && f.valor === valor);
  }

  protected abrirContexto(evento: MouseEvent, dim?: Dimensao, valor?: string): void {
    if (this.editando()) return;
    evento.preventDefault();
    evento.stopPropagation();
    this.contexto.set({ x: Math.min(evento.clientX, innerWidth - 260), y: Math.min(evento.clientY, innerHeight - 120), filtro: dim && valor ? { dim, valor } : null });
  }

  protected verNaAnalise(extra: Filtro | null = null): void {
    this.contexto.set(null);
    const filtros = extra ? [...this.filtros().filter(f => f.dim !== extra.dim), extra] : this.filtros();
    this.analise.set({ filtros, lista: false });
    this.aba.set('analise');
  }

  protected mergulhar(valor: string): void {
    const proxima = this.analiseVisao().proxima;
    if (proxima) this.analise.update(a => ({ ...a, filtros: [...a.filtros, { dim: proxima, valor }] }));
  }

  protected voltarPara(indice: number): void {
    this.analise.update(a => ({ filtros: a.filtros.slice(0, indice), lista: false }));
  }

  protected voltarAnalise(): void {
    const a = this.analise();
    if (a.lista && a.filtros.length && MERGULHO.some(d => !a.filtros.some(f => f.dim === d))) this.analise.update(x => ({ ...x, lista: false }));
    else if (a.filtros.length) this.voltarPara(a.filtros.length - 1);
    else this.aba.set('painel');
  }

  protected alternarLista(): void {
    this.analise.update(a => ({ ...a, lista: !a.lista }));
  }

  protected etapa(l: LinhaPainel): string {
    return valorDaDimensao(l, 'etapa', this.categorias());
  }

  protected situacaoOc(l: LinhaPainel): string {
    return l.situacaoOrdem ? situacoesOrdem[l.situacaoOrdem]?.rotulo ?? l.situacaoOrdem : '';
  }

  protected abrirSolicitacao(id: number): void {
    this.router.navigate(['/solicitacoes'], { queryParams: { visao: 'todas', sc: id } });
  }

  protected abrirOrdem(id: number): void {
    this.router.navigate(['/ordens', id]);
  }

  protected data(valor: string | null): string {
    return valor ? new Date(valor).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  }

  protected compacto(valor: number): string {
    return valor >= 1000 ? `R$ ${(valor / 1000).toLocaleString('pt-BR', { maximumFractionDigits: valor >= 100000 ? 0 : 1 })} mil` : formatarMoeda(valor);
  }

  protected holofote(evento: PointerEvent): void {
    const el = evento.currentTarget as HTMLElement;
    const caixa = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${evento.clientX - caixa.left}px`);
    el.style.setProperty('--my', `${evento.clientY - caixa.top}px`);
  }

  protected pct(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? '—' : `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  }

  protected dias(horas: number | null): string {
    return horas === null ? '—' : `${(Math.round((horas / 24) * 10) / 10).toLocaleString('pt-BR')} dias`;
  }
}
