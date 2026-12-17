import type { EChartsOption } from 'echarts';
import { formatarMoeda } from '../../shared/formatos';
import { Dimensao, DIMENSOES, emitida, Filtro, horasEntre, Intervalo, intervalo, LinhaPainel, media, Periodo, rotuloMes, soma, valorDaDimensao, valorDe } from './calculos-painel';

export type TipoGrafico =
  | 'bar' | 'hbar' | 'stack' | 'polar' | 'waterfall'
  | 'line' | 'area' | 'stackArea' | 'combo' | 'calendar' | 'heatmap'
  | 'pie' | 'donut' | 'rose' | 'treemap' | 'sunburst'
  | 'scatter' | 'bubble' | 'boxplot' | 'radar'
  | 'funnel' | 'sankey'
  | 'kpi' | 'gauge' | 'ring';

export type Medida = 'gasto' | 'ocs' | 'solicitacoes' | 'valor' | 'economia' | 'ticket' | 'prazo' | 'reprovacao' | 'economiaPct';
export type DimGrafico = Dimensao | 'tempo' | 'semana';
export type CategoriaGrafico = 'Comparação' | 'Evolução' | 'Composição' | 'Distribuição' | 'Fluxo' | 'Indicador';

export interface ConfigGrafico {
  tipo: TipoGrafico;
  medida: Medida;
  dim: DimGrafico | null;
  periodo: Periodo | null;
  titulo: string;
}

export interface ContextoGrafico {
  linhas: LinhaPainel[];
  periodo: Periodo;
  categorias: Map<number, string>;
  filtros: Filtro[];
  tetoMensal: number;
}

type Formato = 'moeda' | 'qtd' | 'dias' | 'pct';
type Base = 'oc' | 'sc' | 'decisao';

interface DefMedida {
  rotulo: string;
  base: Base;
  aditiva: boolean;
  formato: Formato;
  calc: (ls: LinhaPainel[]) => number;
}

const economiaDe = (l: LinhaPainel) =>
  l.quantidadePropostas > 1 && l.mediaPropostas && l.valorEscolhido && l.mediaPropostas > l.valorEscolhido ? l.mediaPropostas - l.valorEscolhido : 0;
const reprovada = (l: LinhaPainel) => l.situacao === 'X' || l.reprovacoes > 0;

export const MEDIDAS: Record<Medida, DefMedida> = {
  gasto: { rotulo: 'Gasto', base: 'oc', aditiva: true, formato: 'moeda', calc: ls => soma(ls, l => l.valorOrdem ?? 0) },
  ocs: { rotulo: 'OCs emitidas', base: 'oc', aditiva: true, formato: 'qtd', calc: ls => ls.length },
  solicitacoes: { rotulo: 'Solicitações', base: 'sc', aditiva: true, formato: 'qtd', calc: ls => ls.length },
  valor: { rotulo: 'Valor solicitado', base: 'sc', aditiva: true, formato: 'moeda', calc: ls => soma(ls, valorDe) },
  economia: { rotulo: 'Economia', base: 'oc', aditiva: true, formato: 'moeda', calc: ls => soma(ls, economiaDe) },
  ticket: { rotulo: 'Ticket médio', base: 'oc', aditiva: false, formato: 'moeda', calc: ls => (ls.length ? soma(ls, l => l.valorOrdem ?? 0) / ls.length : 0) },
  prazo: { rotulo: 'Dias até a OC', base: 'oc', aditiva: false, formato: 'dias', calc: ls => (media(ls.map(l => horasEntre(l.dataEnvio, l.dataEmissao)).filter((x): x is number => x !== null)) ?? 0) / 24 },
  reprovacao: { rotulo: 'Reprovação', base: 'decisao', aditiva: false, formato: 'pct', calc: ls => (ls.length ? (ls.filter(reprovada).length / ls.length) * 100 : 0) },
  economiaPct: {
    rotulo: 'Economia na cotação', base: 'oc', aditiva: false, formato: 'pct',
    calc: ls => { const c = ls.filter(l => economiaDe(l) > 0); const b = soma(c, l => l.mediaPropostas!); return b ? (soma(c, economiaDe) / b) * 100 : 0; },
  },
};

export const LISTA_MEDIDAS = Object.keys(MEDIDAS) as Medida[];
const ADITIVAS = LISTA_MEDIDAS.filter(m => MEDIDAS[m].aditiva);
const PERCENTUAIS: Medida[] = ['reprovacao', 'economiaPct'];
const CATEG: DimGrafico[] = ['filial', 'departamento', 'categoria', 'fornecedor', 'comprador', 'solicitante', 'etapa'];
const TEMPO: DimGrafico[] = ['tempo', 'semana'];

export const ROTULO_DIM: Record<DimGrafico, string> = {
  ...(Object.fromEntries(DIMENSOES.map(d => [d.id, d.rotulo])) as Record<Dimensao, string>),
  tempo: 'Dia ou mês',
  semana: 'Dia da semana',
};

export interface DefTipo {
  id: TipoGrafico;
  nome: string;
  cat: CategoriaGrafico;
  dica: string;
  medidas: Medida[] | null;
  dims: DimGrafico[] | null;
  pad: { medida: Medida; dim: DimGrafico | null };
  largura: number;
  altura: number;
}

const t = (id: TipoGrafico, nome: string, cat: CategoriaGrafico, dica: string, medidas: Medida[] | null, dims: DimGrafico[] | null, medida: Medida, dim: DimGrafico | null, largura = 4, altura = 2): DefTipo =>
  ({ id, nome, cat, dica, medidas, dims, pad: { medida, dim }, largura, altura });

export const TIPOS: DefTipo[] = [
  t('bar', 'Colunas', 'Comparação', 'Compara um valor entre grupos. Clique numa coluna para filtrar.', LISTA_MEDIDAS, [...CATEG, 'mes'], 'gasto', 'departamento', 6),
  t('hbar', 'Barras horizontais', 'Comparação', 'Boa para nomes longos, como fornecedores e solicitantes.', LISTA_MEDIDAS, CATEG, 'gasto', 'fornecedor'),
  t('stack', 'Colunas empilhadas', 'Comparação', 'Quanto de cada grupo está em andamento, comprado, recebido, reprovado ou cancelado.', ['solicitacoes', 'valor'], CATEG, 'solicitacoes', 'departamento', 6),
  t('polar', 'Barras radiais', 'Comparação', 'Ranking em formato circular, para poucos grupos.', LISTA_MEDIDAS, CATEG, 'gasto', 'categoria'),
  t('waterfall', 'Cascata', 'Comparação', 'Do período anterior até agora: quanto cada filial somou ou tirou. Clique numa filial para filtrar.', ADITIVAS, null, 'gasto', null, 6),
  t('line', 'Linha', 'Evolução', 'Evolução no período, por dia ou por mês.', LISTA_MEDIDAS, TEMPO, 'gasto', 'tempo', 6),
  t('area', 'Área', 'Evolução', 'Evolução com volume preenchido.', LISTA_MEDIDAS, TEMPO, 'solicitacoes', 'tempo', 6),
  t('stackArea', 'Área empilhada', 'Evolução', 'Evolução dos quatro maiores grupos, somados.', ADITIVAS, CATEG, 'gasto', 'filial', 6),
  t('combo', 'Colunas com média', 'Evolução', 'Cada dia ou mês contra a média do período.', ADITIVAS, null, 'gasto', null, 6),
  t('calendar', 'Calendário', 'Evolução', 'O período em formato de calendário, com a força de cada dia.', LISTA_MEDIDAS, null, 'solicitacoes', null, 6),
  t('heatmap', 'Mapa de calor', 'Evolução', 'Dia da semana × semana do período.', LISTA_MEDIDAS, null, 'solicitacoes', null, 6),
  t('pie', 'Pizza', 'Composição', 'Partes de um todo, para até seis grupos.', ADITIVAS, CATEG, 'gasto', 'categoria'),
  t('donut', 'Rosca', 'Composição', 'Como a pizza, com o percentual no centro ao passar o mouse.', ADITIVAS, CATEG, 'solicitacoes', 'etapa'),
  t('rose', 'Rosa', 'Composição', 'Pizza em que o raio também mostra o tamanho.', ADITIVAS, CATEG, 'gasto', 'departamento'),
  t('treemap', 'Mapa de árvore', 'Composição', 'Filiais e seus departamentos, com a área proporcional ao valor.', ADITIVAS, null, 'gasto', null, 6),
  t('sunburst', 'Explosão solar', 'Composição', 'Filial no anel de dentro, departamentos no de fora.', ADITIVAS, null, 'gasto', null),
  t('scatter', 'Dispersão', 'Distribuição', 'Cada comprador por prazo até a OC e economia na cotação.', null, null, 'gasto', null),
  t('bubble', 'Bolhas', 'Distribuição', 'Fornecedores por quantidade de OCs e ticket, com o tamanho pelo gasto.', null, null, 'gasto', null),
  t('boxplot', 'Caixa (boxplot)', 'Distribuição', 'Como variam os valores das OCs em cada departamento.', null, null, 'gasto', null),
  t('radar', 'Radar', 'Distribuição', 'As quatro maiores filiais em cinco medidas.', null, null, 'gasto', null),
  t('funnel', 'Funil', 'Fluxo', 'Das solicitações criadas às recebidas.', null, null, 'solicitacoes', null),
  t('sankey', 'Fluxo (Sankey)', 'Fluxo', 'De cada departamento para onde foram as solicitações.', ['solicitacoes', 'valor'], null, 'solicitacoes', null, 6),
  t('kpi', 'Indicador', 'Indicador', 'Um número grande com a tendência do período.', LISTA_MEDIDAS, null, 'gasto', null, 3, 2),
  t('gauge', 'Medidor', 'Indicador', 'Projeção do gasto no período contra o orçamento das filiais.', null, null, 'gasto', null, 3, 2),
  t('ring', 'Anel de progresso', 'Indicador', 'Percentual em destaque, como reprovação ou economia.', PERCENTUAIS, null, 'economiaPct', null, 3, 2),
];

export const TIPO = new Map(TIPOS.map(x => [x.id, x]));
export const CATEGORIAS: CategoriaGrafico[] = ['Comparação', 'Evolução', 'Composição', 'Distribuição', 'Fluxo', 'Indicador'];

export function configPadrao(tipo: TipoGrafico): ConfigGrafico {
  const d = TIPO.get(tipo)!;
  return { tipo, medida: d.pad.medida, dim: d.pad.dim, periodo: null, titulo: tituloSugerido(tipo, d.pad.medida, d.pad.dim) };
}

export function tituloSugerido(tipo: TipoGrafico, medida: Medida, dim: DimGrafico | null): string {
  const d = TIPO.get(tipo)!;
  if (!d.medidas && !d.dims) return d.nome;
  const m = MEDIDAS[medida].rotulo;
  if (!dim || !d.dims) return d.medidas ? `${m} · ${d.nome.toLowerCase()}` : d.nome;
  return dim === 'tempo' ? `${m} no período` : `${m} por ${ROTULO_DIM[dim].toLowerCase()}`;
}

interface Cores {
  acao: string; primario: string; tinta: string; tinta2: string; superficie: string; borda: string; neutro: string;
  sucesso: string; erro: string; atencao: string; lavanda: string; sobre: string; paleta: string[];
}

function hexA(cor: string, a: number): string {
  const h = cor.trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return cor;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function lerCores(): Cores {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(n).trim() || '#888888';
  const c = {
    acao: v('--acao'), primario: v('--primario'), tinta: v('--tinta'), tinta2: v('--tinta-2'), superficie: v('--superficie-solida'),
    borda: v('--borda'), neutro: v('--neutro-fundo'), sucesso: v('--sucesso'), erro: v('--erro'), atencao: v('--atencao'), lavanda: v('--lavanda-forte'), sobre: v('--primario-texto'),
  };
  return { ...c, paleta: [c.primario, hexA(c.primario, .62), hexA(c.primario, .38), c.tinta2, hexA(c.tinta2, .55), hexA(c.lavanda, .7), hexA(c.tinta2, .3), hexA(c.primario, .2)] };
}

const FONTE = 'Inter, system-ui, sans-serif';
const num = (v: number, casas = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas });

export function formatar(medida: Medida, v: number): string {
  switch (MEDIDAS[medida].formato) {
    case 'moeda': return formatarMoeda(v);
    case 'qtd': return num(v);
    case 'dias': return `${num(v, 1)} d`;
    case 'pct': return `${num(v, 1)}%`;
  }
}

function eixo(medida: Medida, v: number): string {
  if (MEDIDAS[medida].formato !== 'moeda') return formatar(medida, v);
  const a = Math.abs(v);
  return a >= 1e6 ? `R$ ${num(v / 1e6, 1)} mi` : a >= 1e3 ? `R$ ${num(v / 1e3, a >= 1e5 ? 0 : 1)} mil` : `R$ ${num(v)}`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const dentro = (data: string | null, i: { inicio: Date; fim: Date }) => {
  if (!data) return false;
  const x = new Date(data).getTime();
  return x >= i.inicio.getTime() && x < i.fim.getTime();
};

const dataBase = (l: LinhaPainel, base: Base) => (base === 'oc' ? l.dataEmissao : base === 'sc' ? l.dataCriacao : l.dataDecisao);

function daMedida(linhas: LinhaPainel[], medida: Medida, i: { inicio: Date; fim: Date }): LinhaPainel[] {
  const base = MEDIDAS[medida].base;
  return linhas.filter(l => (base !== 'oc' || emitida(l)) && dentro(dataBase(l, base), i));
}

interface Eixo { chaves: string[]; rotulos: string[]; porMes: boolean }

function eixoTempo(i: Intervalo): Eixo {
  const amanha = new Date();
  amanha.setHours(24, 0, 0, 0);
  const fim = new Date(Math.min(i.fim.getTime(), amanha.getTime()));
  const porMes = (fim.getTime() - i.inicio.getTime()) / 864e5 > 62;
  const chaves: string[] = [];
  const rotulos: string[] = [];
  if (porMes) {
    for (let d = new Date(i.inicio); d < fim; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const k = d.toLocaleDateString('sv-SE').slice(0, 7);
      chaves.push(k);
      rotulos.push(rotuloMes(k));
    }
  } else {
    for (let d = new Date(i.inicio); d < fim; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      chaves.push(d.toLocaleDateString('sv-SE'));
      rotulos.push(d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
    }
  }
  return { chaves, rotulos, porMes };
}

const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

interface Grupo { nome: string; valor: number; linhas: LinhaPainel[] }

function chaveDim(l: LinhaPainel, dim: Dimensao, cats: Map<number, string>) {
  return valorDaDimensao(l, dim, cats);
}

function agrupar(rows: LinhaPainel[], dim: DimGrafico, medida: Medida, x: Contexto, limite = 0): Grupo[] {
  const md = MEDIDAS[medida];
  if (dim === 'tempo') {
    const e = eixoTempo(x.i);
    const corte = e.porMes ? 7 : 10;
    const mapa = new Map<string, LinhaPainel[]>();
    for (const l of rows) {
      const k = new Date(dataBase(l, md.base)!).toLocaleDateString('sv-SE').slice(0, corte);
      mapa.set(k, [...(mapa.get(k) ?? []), l]);
    }
    return e.chaves.map((k, j) => { const ls = mapa.get(k) ?? []; return { nome: e.rotulos[j], valor: md.calc(ls), linhas: ls }; });
  }
  if (dim === 'semana') {
    const por = SEMANA.map(() => [] as LinhaPainel[]);
    for (const l of rows) por[(new Date(dataBase(l, md.base)!).getDay() + 6) % 7].push(l);
    return SEMANA.map((nome, j) => ({ nome, valor: md.calc(por[j]), linhas: por[j] }));
  }
  const mapa = new Map<string, LinhaPainel[]>();
  for (const l of rows) {
    const k = chaveDim(l, dim, x.cats);
    mapa.set(k, [...(mapa.get(k) ?? []), l]);
  }
  const lista = [...mapa.entries()].map(([nome, ls]) => ({ nome, valor: md.calc(ls), linhas: ls }));
  if (dim === 'mes') {
    const quando = (g: Grupo) => Math.min(...g.linhas.map(l => new Date(l.dataEmissao ?? l.dataCriacao).getTime()));
    return lista.sort((a, b) => quando(a) - quando(b));
  }
  lista.sort((a, b) => b.valor - a.valor || b.linhas.length - a.linhas.length);
  return limite ? lista.slice(0, limite) : lista;
}

function comOutros(lista: Grupo[], n: number): Grupo[] {
  if (lista.length <= n) return lista;
  const resto = lista.slice(n - 1);
  return [...lista.slice(0, n - 1), { nome: 'Outros', valor: soma(resto, g => g.valor), linhas: resto.flatMap(g => g.linhas) }];
}

const DESTINOS = ['Em andamento', 'Comprada', 'Recebida', 'Reprovada', 'Cancelada'] as const;
const destino = (l: LinhaPainel) =>
  emitida(l) ? (l.situacaoOrdem === 'R' ? 'Recebida' : 'Comprada') : l.situacao === 'X' ? 'Reprovada' : l.situacao === 'K' ? 'Cancelada' : 'Em andamento';
const corDestino = (c: Cores): Record<string, string> => ({ 'Em andamento': c.lavanda, Comprada: c.primario, Recebida: c.sucesso, Reprovada: c.erro, Cancelada: c.tinta2 });

interface Contexto { i: Intervalo; cats: Map<number, string>; c: Cores; m: boolean; e: boolean; anim: boolean; filtros: Filtro[]; tetoMensal: number }

export interface Montado {
  opcao: EChartsOption;
  clique?: (p: { name?: string; dataIndex?: number; data?: unknown; treePathInfo?: { name: string }[]; dataType?: string }) => Filtro | null;
}

const FILTRAVEIS = new Set<string>(DIMENSOES.map(d => d.id));
const filtroDe = (dim: DimGrafico | null, nome: string | undefined, porMes = false): Filtro | null =>
  !dim || !nome || nome === 'Outros' ? null : FILTRAVEIS.has(dim) ? { dim: dim as Dimensao, valor: nome } : dim === 'tempo' && porMes ? { dim: 'mes', valor: nome } : null;

function apagado(x: Contexto, dim: DimGrafico | null, nome: string): boolean {
  const f = x.filtros.find(q => q.dim === dim || (dim === 'tempo' && q.dim === 'mes'));
  return !!f && f.valor !== nome;
}

function base(x: Contexto): EChartsOption {
  return { animation: x.anim, animationDuration: 450, animationDurationUpdate: 380, animationEasingUpdate: 'cubicInOut', color: x.c.paleta, textStyle: { fontFamily: FONTE }, backgroundColor: 'transparent' };
}

function dica(x: Contexto, extra: object): EChartsOption['tooltip'] {
  if (x.m) return { show: false };
  return {
    confine: true, backgroundColor: x.c.superficie, borderColor: x.c.borda, borderWidth: 1, padding: [8, 10],
    textStyle: { color: x.c.tinta, fontSize: 12, fontFamily: FONTE }, extraCssText: 'border-radius:10px;box-shadow:0 12px 32px -14px rgba(0,0,0,.35);', ...extra,
  };
}

const grade = (x: Contexto, extra: object = {}) => (x.m ? { left: 2, right: 2, top: 4, bottom: 2, containLabel: false } : { left: 6, right: 14, top: 14, bottom: 4, containLabel: true, ...extra });

const eixoCat = (x: Contexto, nomes: string[], extra: object = {}) => ({
  type: 'category' as const, data: nomes, axisLine: { show: !x.m, lineStyle: { color: x.c.borda } }, axisTick: { show: false },
  axisLabel: { show: !x.m, color: x.c.tinta2, fontSize: x.e ? 10 : 11, hideOverlap: true, width: x.e ? 56 : 76, overflow: 'truncate' as const }, ...extra,
});

const eixoVal = (x: Contexto, medida: Medida, extra: object = {}) => ({
  type: 'value' as const, splitLine: { show: !x.m, lineStyle: { color: x.c.borda, type: 'dashed' as const } },
  axisLabel: { show: !x.m, color: x.c.tinta2, fontSize: x.e ? 10 : 11, formatter: (v: number) => eixo(medida, v) }, ...extra,
});

const legenda = (x: Contexto, extra: object = {}) =>
  x.m ? { show: false } : { type: 'scroll' as const, top: 0, right: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, itemGap: 12, pageTextStyle: { color: x.c.tinta2 }, textStyle: { color: x.c.tinta2, fontSize: 11 }, ...extra };

const gradiente = (cor: string, a: number) => ({ type: 'linear' as const, x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: hexA(cor, a) }, { offset: 1, color: hexA(cor, 0) }] });

const vazio = (x: Contexto, texto: string): EChartsOption => ({
  ...base(x), graphic: [{ type: 'text', left: 'center', top: 'middle', style: { text: x.m ? '' : texto, fill: x.c.tinta2, fontSize: 12, fontFamily: FONTE } }],
});

const fmtTip = (medida: Medida) => (v: unknown) => (typeof v === 'number' ? formatar(medida, v) : '—');
const opac = (x: Contexto, dim: DimGrafico | null, nome: string) => (apagado(x, dim, nome) ? { opacity: .3 } : {});

type Bruto = { opcao: object; clique?: Montado['clique'] };
type Construtor = (rows: LinhaPainel[], cfg: ConfigGrafico, x: Contexto, todas: LinhaPainel[]) => Bruto;

const B: Record<TipoGrafico, Construtor> = {
  bar: (rows, cfg, x) => {
    const d = agrupar(rows, cfg.dim!, cfg.medida, x, 12);
    if (!d.length) return { opcao: vazio(x, 'Nada neste recorte.') };
    return {
      opcao: {
        ...base(x), grid: grade(x), tooltip: dica(x, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: hexA(x.c.primario, .06) } }, valueFormatter: fmtTip(cfg.medida) }),
        xAxis: eixoCat(x, d.map(g => g.nome)), yAxis: eixoVal(x, cfg.medida),
        series: [{
          type: 'bar', name: MEDIDAS[cfg.medida].rotulo, barMaxWidth: 30, emphasis: { focus: 'self' }, blur: { itemStyle: { opacity: .35 } },
          itemStyle: { color: x.c.primario, borderRadius: [5, 5, 0, 0] },
          data: d.map(g => ({ name: g.nome, value: g.valor, itemStyle: opac(x, cfg.dim, g.nome) })),
        }],
      },
      clique: p => filtroDe(cfg.dim, p.name),
    };
  },

  hbar: (rows, cfg, x) => {
    const d = agrupar(rows, cfg.dim!, cfg.medida, x, x.m ? 6 : 10);
    if (!d.length) return { opcao: vazio(x, 'Nada neste recorte.') };
    return {
      opcao: {
        ...base(x), grid: grade(x, { left: x.e ? 6 : 12, right: x.e ? 58 : 86, top: 10, bottom: 6 }), tooltip: dica(x, { trigger: 'axis', axisPointer: { type: 'none' }, valueFormatter: fmtTip(cfg.medida) }),
        yAxis: eixoCat(x, d.map(g => g.nome), { inverse: true, axisLine: { show: false }, axisLabel: { show: !x.m, color: x.c.tinta, fontSize: x.e ? 10.5 : 11, width: x.e ? 88 : 150, overflow: 'truncate' } }),
        xAxis: eixoVal(x, cfg.medida, { splitLine: { show: false }, axisLabel: { show: false } }),
        series: [{
          type: 'bar', name: MEDIDAS[cfg.medida].rotulo, barMaxWidth: 14, showBackground: !x.m, backgroundStyle: { color: x.c.neutro, borderRadius: 99 },
          itemStyle: { color: x.c.primario, borderRadius: 99 }, emphasis: { focus: 'self' }, blur: { itemStyle: { opacity: .35 } },
          label: { show: !x.m, position: 'right', formatter: (p: { value: unknown }) => eixo(cfg.medida, Number(p.value)), color: x.c.tinta, fontSize: 11 },
          data: d.map(g => ({ name: g.nome, value: g.valor, itemStyle: opac(x, cfg.dim, g.nome) })),
        }],
      },
      clique: p => filtroDe(cfg.dim, p.name),
    };
  },

  stack: (rows, cfg, x) => {
    const cats = agrupar(rows, cfg.dim!, cfg.medida, x, 8);
    if (!cats.length) return { opcao: vazio(x, 'Nada neste recorte.') };
    const cor = corDestino(x.c);
    return {
      opcao: {
        ...base(x), grid: grade(x, { top: 30 }), legend: legenda(x), tooltip: dica(x, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: hexA(x.c.primario, .06) } }, valueFormatter: fmtTip(cfg.medida) }),
        xAxis: eixoCat(x, cats.map(g => g.nome)), yAxis: eixoVal(x, cfg.medida),
        series: DESTINOS.map((s, k) => ({
          name: s, type: 'bar' as const, stack: 't', barMaxWidth: 30, emphasis: { focus: 'series' as const },
          itemStyle: { color: cor[s], borderRadius: k === DESTINOS.length - 1 ? [4, 4, 0, 0] : 0 },
          data: cats.map(g => MEDIDAS[cfg.medida].calc(g.linhas.filter(l => destino(l) === s))),
        })),
      },
      clique: p => filtroDe(cfg.dim, p.name),
    };
  },

  polar: (rows, cfg, x) => {
    const d = agrupar(rows, cfg.dim!, cfg.medida, x, 7).reverse();
    if (!d.length) return { opcao: vazio(x, 'Nada neste recorte.') };
    const max = Math.max(1, ...d.map(g => g.valor));
    return {
      opcao: {
        ...base(x),
        polar: { radius: [x.m ? '14%' : '20%', x.m ? '96%' : '84%'], center: ['50%', '52%'] }, angleAxis: { max: max * 1.34, startAngle: 90, show: false },
        radiusAxis: { type: 'category', data: d.map(g => g.nome), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { show: !x.m, color: x.c.tinta2, fontSize: 10, interval: 0, width: x.e ? 62 : 90, overflow: 'truncate' }, z: 10 },
        tooltip: dica(x, { trigger: 'item', formatter: (p: { name: string; value: number }) => `<b>${esc(p.name)}</b><br>${formatar(cfg.medida, p.value)}` }),
        series: [{
          type: 'bar', coordinateSystem: 'polar', roundCap: true, barWidth: '62%', emphasis: { focus: 'self' }, blur: { itemStyle: { opacity: .35 } },
          data: d.map((g, k) => ({ name: g.nome, value: g.valor, itemStyle: { color: x.c.paleta[(d.length - 1 - k) % x.c.paleta.length], ...opac(x, cfg.dim, g.nome) } })),
        }],
      },
      clique: p => filtroDe(cfg.dim, p.name),
    };
  },

  waterfall: (rows, cfg, x, todas) => {
    const antes = agrupar(daMedida(todas, cfg.medida, x.i.antes), 'filial', cfg.medida, x);
    const agora = agrupar(rows, 'filial', cfg.medida, x);
    const nomes = [...new Set([...agora.map(g => g.nome), ...antes.map(g => g.nome)])];
    const v = (l: Grupo[], n: string) => l.find(g => g.nome === n)?.valor ?? 0;
    const etapas = nomes.map(n => ({ n, d: v(agora, n) - v(antes, n) })).filter(e => e.d).sort((a, b) => b.d - a.d);
    const inicial = soma(antes, g => g.valor);
    if (!inicial && !etapas.length) return { opcao: vazio(x, 'Nada neste recorte.') };
    const cats = ['Antes', ...etapas.map(e => e.n), 'Agora'];
    const aux: (number | string)[] = [0];
    const vals: { value: number | string; real: number; itemStyle: { color: string } }[] = [{ value: inicial, real: inicial, itemStyle: { color: x.c.tinta2 } }];
    let acc = inicial;
    for (const e of etapas) {
      if (e.d >= 0) { aux.push(acc); acc += e.d; } else { acc += e.d; aux.push(acc); }
      vals.push({ value: Math.abs(e.d), real: e.d, itemStyle: { color: e.d >= 0 === (cfg.medida !== 'gasto') ? x.c.sucesso : x.c.atencao } });
    }
    aux.push(0);
    vals.push({ value: acc, real: acc, itemStyle: { color: x.c.primario } });
    const meio = (k: number) => k > 0 && k < cats.length - 1;
    return {
      opcao: {
        ...base(x), grid: grade(x, { top: 22 }),
        tooltip: dica(x, {
          trigger: 'axis', axisPointer: { type: 'none' },
          formatter: (ps: { seriesIndex: number; dataIndex: number; name: string; data: { real: number } }[]) => {
            const p = ps.find(q => q.seriesIndex === 1);
            if (!p) return '';
            return meio(p.dataIndex) ? `<b>${esc(p.name)}</b><br>${p.data.real >= 0 ? '+' : '−'}${formatar(cfg.medida, Math.abs(p.data.real))} contra o período anterior` : `<b>${p.name === 'Antes' ? 'Período anterior' : 'Agora'}</b><br>${formatar(cfg.medida, p.data.real)}`;
          },
        }),
        xAxis: eixoCat(x, cats), yAxis: eixoVal(x, cfg.medida),
        series: [
          { type: 'bar', stack: 'w', data: aux, itemStyle: { color: 'transparent' }, emphasis: { disabled: true }, silent: true, barMaxWidth: 36 },
          {
            type: 'bar', stack: 'w', data: vals, barMaxWidth: 36, barMinHeight: x.m ? 1 : 4, itemStyle: { borderRadius: 3 },
            label: { show: !x.m && cats.length <= 9, position: 'top', fontSize: 10, color: x.c.tinta2, formatter: (p: { dataIndex: number; data: { real: number } }) => (meio(p.dataIndex) ? (p.data.real >= 0 ? '+' : '−') : '') + eixo(cfg.medida, Math.abs(p.data.real)) },
          },
        ],
      },
      clique: p => (p.dataIndex !== undefined && meio(p.dataIndex) ? { dim: 'filial', valor: cats[p.dataIndex] } : null),
    };
  },

  line: (rows, cfg, x) => serie(rows, cfg, x, false),
  area: (rows, cfg, x) => serie(rows, cfg, x, true),

  stackArea: (rows, cfg, x) => {
    const top = agrupar(rows, cfg.dim!, cfg.medida, x, 4);
    const e = eixoTempo(x.i);
    if (!top.length) return { opcao: vazio(x, 'Nada neste recorte.') };
    return {
      opcao: {
        ...base(x), grid: grade(x, { top: 30 }), legend: legenda(x), tooltip: dica(x, { trigger: 'axis', valueFormatter: fmtTip(cfg.medida) }),
        xAxis: eixoCat(x, e.rotulos, { boundaryGap: false }), yAxis: eixoVal(x, cfg.medida),
        series: top.map((g, k) => ({
          name: g.nome, type: 'line' as const, stack: 'a', smooth: .3, showSymbol: false, emphasis: { focus: 'series' as const },
          lineStyle: { width: x.m ? 1 : 1.5, color: x.c.paleta[k] }, itemStyle: { color: x.c.paleta[k] }, areaStyle: { color: hexA(x.c.paleta[k], .28) },
          data: agrupar(g.linhas, 'tempo', cfg.medida, x).map(q => q.valor),
        })),
      },
      clique: p => filtroDe(cfg.dim, (p as { seriesName?: string }).seriesName),
    };
  },

  combo: (rows, cfg, x) => {
    const d = agrupar(rows, 'tempo', cfg.medida, x);
    const comValor = d.filter(g => g.valor > 0);
    const med = comValor.length ? soma(comValor, g => g.valor) / comValor.length : 0;
    const porMes = eixoTempo(x.i).porMes;
    return {
      opcao: {
        ...base(x), grid: grade(x, { top: 30 }), legend: legenda(x), tooltip: dica(x, { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: hexA(x.c.primario, .06) } }, valueFormatter: fmtTip(cfg.medida) }),
        xAxis: eixoCat(x, d.map(g => g.nome)), yAxis: eixoVal(x, cfg.medida),
        series: [
          { type: 'bar', name: MEDIDAS[cfg.medida].rotulo, barMaxWidth: 22, emphasis: { focus: 'self' }, blur: { itemStyle: { opacity: .35 } }, itemStyle: { borderRadius: [4, 4, 0, 0] }, data: d.map(g => ({ value: g.valor, itemStyle: { color: g.valor >= med ? x.c.primario : hexA(x.c.primario, .5) } })) },
          { type: 'line', name: `Média ${porMes ? 'mensal' : 'diária'}`, data: d.map(() => Math.round(med * 100) / 100), symbol: 'none', lineStyle: { type: 'dashed', width: 1.5, color: x.c.tinta2 }, itemStyle: { color: x.c.tinta2 } },
        ],
      },
      clique: p => filtroDe('tempo', p.name, porMes),
    };
  },

  calendar: (rows, cfg, x) => {
    const e = eixoTempo(x.i);
    const dias = new Map<string, LinhaPainel[]>();
    for (const l of rows) {
      const k = new Date(dataBase(l, MEDIDAS[cfg.medida].base)!).toLocaleDateString('sv-SE');
      dias.set(k, [...(dias.get(k) ?? []), l]);
    }
    const dados = [...dias.entries()].map(([k, ls]) => [k, MEDIDAS[cfg.medida].calc(ls)] as [string, number]).filter(d => d[1] > 0);
    const max = Math.max(1, ...dados.map(d => d[1]));
    const ini = x.i.inicio.toLocaleDateString('sv-SE');
    const ultimo = e.porMes ? new Date(Math.min(x.i.fim.getTime() - 864e5, Date.now())) : new Date(e.chaves[e.chaves.length - 1] + 'T12:00');
    return {
      opcao: {
        ...base(x), tooltip: dica(x, { formatter: (p: { value: [string, number] }) => `<b>${p.value[0].split('-').reverse().join('/')}</b><br>${formatar(cfg.medida, p.value[1])}` }),
        visualMap: { show: !x.m, min: 0, max, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 10, itemHeight: 110, calculable: false, text: ['mais', 'menos'], textStyle: { color: x.c.tinta2, fontSize: 11 }, inRange: { color: [x.c.neutro, hexA(x.c.primario, .55), x.c.primario] } },
        calendar: {
          range: [ini, ultimo.toLocaleDateString('sv-SE')], orient: 'horizontal', left: x.m ? 4 : x.e ? 24 : 34, right: x.m ? 4 : x.e ? 6 : 12, top: x.m ? 4 : 20, bottom: x.m ? 4 : 42, cellSize: ['auto', 'auto'],
          splitLine: { show: false }, yearLabel: { show: false }, monthLabel: { show: !x.m, nameMap: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], color: x.c.tinta2, fontSize: 11 },
          dayLabel: { show: !x.m, firstDay: 1, nameMap: ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], color: x.c.tinta2, fontSize: 11 }, itemStyle: { color: x.c.neutro, borderColor: x.c.superficie, borderWidth: x.m ? 1 : 3 },
        },
        series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: dados, emphasis: { itemStyle: { borderColor: x.c.tinta, borderWidth: 1 } } }],
      },
    };
  },

  heatmap: (rows, cfg, x) => {
    const md = MEDIDAS[cfg.medida];
    const ini = x.i.inicio;
    const seg0 = (ini.getDay() + 6) % 7;
    const semanaDe = (d: Date) => Math.floor((Math.floor((d.getTime() - ini.getTime()) / 864e5) + seg0) / 7);
    const total = semanaDe(new Date(Math.min(x.i.fim.getTime() - 1, Date.now()))) + 1;
    const g = new Map<string, LinhaPainel[]>();
    for (const l of rows) {
      const d = new Date(dataBase(l, md.base)!);
      const k = `${semanaDe(d)}|${(d.getDay() + 6) % 7}`;
      g.set(k, [...(g.get(k) ?? []), l]);
    }
    const dados: [number, number, number][] = [];
    let max = 1;
    for (let s = 0; s < total; s++) for (let y = 0; y < 7; y++) { const v = md.calc(g.get(`${s}|${y}`) ?? []); max = Math.max(max, v); dados.push([s, y, v]); }
    const xs = Array.from({ length: total }, (_, s) => new Date(ini.getTime() + (s * 7 - seg0) * 864e5).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
    return {
      opcao: {
        ...base(x), grid: x.m ? { left: 2, right: 2, top: 2, bottom: 2 } : { left: x.e ? 30 : 38, right: 8, top: 4, bottom: 44 },
        tooltip: dica(x, { formatter: (p: { value: [number, number, number] }) => `<b>${SEMANA[p.value[1]]}, semana de ${xs[p.value[0]]}</b><br>${formatar(cfg.medida, p.value[2])}` }),
        visualMap: { show: !x.m, min: 0, max, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 10, itemHeight: 110, calculable: false, text: ['mais', 'menos'], textStyle: { color: x.c.tinta2, fontSize: 11 }, dimension: 2, inRange: { color: [x.c.neutro, hexA(x.c.primario, .55), x.c.primario] } },
        xAxis: eixoCat(x, xs, { axisLine: { show: false } }), yAxis: eixoCat(x, SEMANA, { inverse: true, axisLine: { show: false } }),
        series: [{ type: 'heatmap', data: dados, itemStyle: { borderColor: x.c.superficie, borderWidth: x.m ? 1 : total > 20 ? 1 : 3, borderRadius: 4 }, emphasis: { itemStyle: { borderColor: x.c.tinta, borderWidth: 1 } } }],
      },
    };
  },

  pie: (rows, cfg, x) => pizza(rows, cfg, x, 'pie'),
  donut: (rows, cfg, x) => pizza(rows, cfg, x, 'donut'),
  rose: (rows, cfg, x) => pizza(rows, cfg, x, 'rose'),

  treemap: (rows, cfg, x) => {
    const h = hierarquia(rows, cfg.medida, x);
    if (!h.length) return { opcao: vazio(x, 'Nada neste recorte.') };
    return {
      opcao: {
        ...base(x), tooltip: dica(x, { formatter: (p: { treePathInfo: { name: string }[]; value: number }) => `<b>${p.treePathInfo.slice(1).map(q => esc(q.name)).join(' › ')}</b><br>${formatar(cfg.medida, p.value)}` }),
        series: [{
          type: 'treemap', data: h, roam: false, nodeClick: false, breadcrumb: { show: false }, left: 0, right: 0, top: 0, bottom: 0,
          label: { show: !x.m, formatter: (p: { name: string; value: number }) => `${p.name}\n{v|${eixo(cfg.medida, p.value)}}`, fontSize: 11, color: x.c.sobre, rich: { v: { fontSize: 11, color: x.c.sobre, padding: [3, 0, 0, 0] } } },
          upperLabel: { show: !x.m, height: 20, color: x.c.sobre, fontSize: 11, fontWeight: 600 },
          levels: [{ itemStyle: { borderColor: x.c.superficie, borderWidth: x.m ? 1 : 3, gapWidth: x.m ? 1 : 3 } }, { colorSaturation: [.35, .6], itemStyle: { borderColorSaturation: .5, gapWidth: 1, borderWidth: 1 } }],
        }],
      },
      clique: p => cliqueArvore(p),
    };
  },

  sunburst: (rows, cfg, x) => {
    const h = hierarquia(rows, cfg.medida, x);
    if (!h.length) return { opcao: vazio(x, 'Nada neste recorte.') };
    return {
      opcao: {
        ...base(x), tooltip: dica(x, { formatter: (p: { treePathInfo: { name: string }[]; value: number }) => `<b>${p.treePathInfo.slice(1).map(q => esc(q.name)).join(' › ')}</b><br>${formatar(cfg.medida, p.value)}` }),
        series: [{
          type: 'sunburst', data: h, radius: [x.m ? '8%' : '12%', x.m ? '96%' : '92%'], nodeClick: false, sort: undefined, emphasis: { focus: 'ancestor' },
          itemStyle: { borderColor: x.c.superficie, borderWidth: x.m ? 1 : 2 }, label: { show: !x.m, minAngle: 14, fontSize: 10, color: x.c.sobre },
          levels: [{}, { label: { rotate: 'tangential' } }, { itemStyle: { opacity: .78 }, label: { rotate: 'radial', align: 'right' } }],
        }],
      },
      clique: p => cliqueArvore(p),
    };
  },

  scatter: (rows, _cfg, x) => {
    const pts = agrupar(rows, 'comprador', 'ocs', x).filter(g => g.nome !== 'Sem comprador').map(g => ({ name: g.nome, value: [MEDIDAS.prazo.calc(g.linhas), MEDIDAS.economiaPct.calc(g.linhas), g.linhas.length] }));
    if (!pts.length) return { opcao: vazio(x, 'Nenhuma OC no período.') };
    return {
      opcao: {
        ...base(x), grid: grade(x, { bottom: 24, left: 10 }),
        tooltip: dica(x, { trigger: 'item', formatter: (p: { data: { name: string; value: number[] } }) => `<b>${esc(p.data.name)}</b><br>${num(p.data.value[0], 1)} dias até a OC · economia ${num(p.data.value[1], 1)}%<br>${p.data.value[2]} OCs` }),
        xAxis: eixoVal(x, 'prazo', { scale: true, name: x.m ? '' : 'Dias até a OC', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: x.c.tinta2, fontSize: 11 } }),
        yAxis: eixoVal(x, 'economiaPct', { scale: true, name: x.m ? '' : 'Economia', nameTextStyle: { color: x.c.tinta2, fontSize: 11, align: 'left' } }),
        series: [{ type: 'scatter', data: pts, symbolSize: x.m ? 5 : 13, itemStyle: { color: hexA(x.c.primario, .75), borderColor: x.c.primario }, emphasis: { focus: 'self', scale: 1.4 }, blur: { itemStyle: { opacity: .3 } } }],
      },
      clique: p => filtroDe('comprador', (p.data as { name?: string })?.name),
    };
  },

  bubble: (rows, _cfg, x) => {
    const gs = agrupar(rows, 'fornecedor', 'gasto', x, 20);
    if (!gs.length) return { opcao: vazio(x, 'Nenhuma OC no período.') };
    const max = Math.max(1, ...gs.map(g => g.valor));
    return {
      opcao: {
        ...base(x), grid: grade(x, { bottom: 24, left: 10 }),
        tooltip: dica(x, { trigger: 'item', formatter: (p: { data: { name: string; value: number[] } }) => `<b>${esc(p.data.name)}</b><br>${p.data.value[0]} OCs · ticket ${formatarMoeda(p.data.value[1])}<br>Gasto ${formatarMoeda(p.data.value[2])}` }),
        xAxis: eixoVal(x, 'ocs', { scale: true, minInterval: 1, name: x.m ? '' : 'OCs', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: x.c.tinta2, fontSize: 11 } }),
        yAxis: eixoVal(x, 'ticket', { scale: true, name: x.m ? '' : 'Ticket médio', nameTextStyle: { color: x.c.tinta2, fontSize: 11, align: 'left' } }),
        series: [{
          type: 'scatter', emphasis: { focus: 'self' }, blur: { itemStyle: { opacity: .25 } },
          symbolSize: (v: number[]) => (x.m ? 3 : 8) + Math.sqrt(v[2] / max) * (x.m ? 10 : 34),
          data: gs.map((g, k) => ({ name: g.nome, value: [g.linhas.length, MEDIDAS.ticket.calc(g.linhas), g.valor], itemStyle: { color: hexA(x.c.paleta[k % 5], .55), borderColor: x.c.paleta[k % 5] } })),
        }],
      },
      clique: p => filtroDe('fornecedor', (p.data as { name?: string })?.name),
    };
  },

  boxplot: (rows, _cfg, x) => {
    const gs = agrupar(rows, 'departamento', 'ocs', x, 6);
    if (!gs.length) return { opcao: vazio(x, 'Nenhuma OC no período.') };
    const q = (a: number[], p: number) => { const k = (a.length - 1) * p, lo = Math.floor(k), hi = Math.ceil(k); return a[lo] + (a[hi] - a[lo]) * (k - lo); };
    const st = gs.map(g => { const a = g.linhas.map(l => l.valorOrdem ?? 0).sort((u, v) => u - v); return [a[0], q(a, .25), q(a, .5), q(a, .75), a[a.length - 1]].map(Math.round); });
    return {
      opcao: {
        ...base(x), grid: grade(x),
        tooltip: dica(x, { trigger: 'item', formatter: (p: { name: string; data: number[] }) => { const a = p.data.length === 6 ? p.data.slice(1) : p.data; return `<b>${esc(p.name)}</b><br>Maior ${formatarMoeda(a[4])}<br>3º quartil ${formatarMoeda(a[3])}<br>Mediana ${formatarMoeda(a[2])}<br>1º quartil ${formatarMoeda(a[1])}<br>Menor ${formatarMoeda(a[0])}`; } }),
        xAxis: eixoCat(x, gs.map(g => g.nome)), yAxis: eixoVal(x, 'gasto'),
        series: [{ type: 'boxplot', data: st, boxWidth: [6, x.m ? 12 : 34], itemStyle: { color: hexA(x.c.primario, .16), borderColor: x.c.primario, borderWidth: 1.5 }, emphasis: { itemStyle: { borderColor: x.c.tinta } } }],
      },
      clique: p => filtroDe('departamento', p.name),
    };
  },

  radar: (rows, _cfg, x, todas) => {
    const meds: Medida[] = ['gasto', 'ocs', 'economia', 'ticket', 'solicitacoes'];
    const ks = agrupar(rows, 'filial', 'gasto', x, 4).map(g => g.nome);
    if (!ks.length) return { opcao: vazio(x, 'Nenhuma OC no período.') };
    const vals = ks.map(k => meds.map(md => MEDIDAS[md].calc(daMedida(todas.filter(l => l.filial === k), md, x.i))));
    const max = meds.map((_, j) => Math.max(1, ...vals.map(v => v[j])) * 1.08);
    return {
      opcao: {
        ...base(x), legend: x.m ? { show: false } : legenda(x, { left: 0, right: 'auto' }),
        tooltip: dica(x, { trigger: 'item', formatter: (p: { name: string; value: number[] }) => `<b>${esc(p.name)}</b><br>` + meds.map((k, j) => `${MEDIDAS[k].rotulo}: ${formatar(k, p.value[j])}`).join('<br>') }),
        radar: {
          indicator: meds.map((k, j) => ({ name: MEDIDAS[k].rotulo, max: max[j] })), radius: x.m ? '78%' : '62%', center: ['50%', x.m ? '52%' : '56%'], splitNumber: 4,
          axisName: { show: !x.m, color: x.c.tinta2, fontSize: 11 }, splitLine: { lineStyle: { color: x.c.borda } }, splitArea: { show: false }, axisLine: { lineStyle: { color: x.c.borda } },
        },
        series: [{
          type: 'radar', symbol: 'none', emphasis: { focus: 'self', areaStyle: { opacity: .3 } },
          data: ks.map((k, j) => ({ name: k, value: vals[j], lineStyle: { color: x.c.paleta[j], width: x.m ? 1 : 2 }, itemStyle: { color: x.c.paleta[j] }, areaStyle: { color: hexA(x.c.paleta[j], .1) } })),
        }],
      },
      clique: p => filtroDe('filial', p.name),
    };
  },

  funnel: (_rows, _cfg, x, todas) => {
    const sc = daMedida(todas, 'solicitacoes', x.i);
    const passos = [
      ['Solicitadas', sc.length],
      ['Com propostas', sc.filter(l => l.quantidadePropostas > 0).length],
      ['Aprovadas', sc.filter(l => l.dataDecisao && l.situacao !== 'X').length],
      ['OC emitida', sc.filter(emitida).length],
      ['Recebidas', sc.filter(l => emitida(l) && l.situacaoOrdem === 'R').length],
    ] as [string, number][];
    if (!sc.length) return { opcao: vazio(x, 'Nenhuma solicitação no período.') };
    const cores = [x.c.primario, hexA(x.c.primario, .8), x.c.lavanda, hexA(x.c.sucesso, .8), x.c.sucesso];
    return {
      opcao: {
        ...base(x), tooltip: dica(x, { trigger: 'item', formatter: (p: { name: string; value: number }) => `<b>${p.name}</b><br>${num(p.value)} solicitações · ${Math.round((p.value / Math.max(1, sc.length)) * 100)}% do total` }),
        series: [{
          type: 'funnel', left: x.m ? 2 : '8%', right: x.m ? 2 : '8%', top: x.m ? 2 : 6, bottom: x.m ? 2 : 6, minSize: '26%', gap: x.m ? 1 : 4, sort: 'none',
          label: { show: !x.m, position: 'inside', formatter: (p: { name: string; value: number }) => `${p.name}  {v|${num(p.value)}}`, color: x.c.sobre, fontSize: 12, rich: { v: { fontWeight: 700, fontSize: 12, color: x.c.sobre } } },
          itemStyle: { borderWidth: 0 }, data: passos.map(([n, v], k) => ({ name: n, value: v, itemStyle: { color: cores[k] } })),
        }],
      },
    };
  },

  sankey: (rows, cfg, x) => {
    const gs = agrupar(rows, 'departamento', cfg.medida, x, 6);
    if (!gs.length) return { opcao: vazio(x, 'Nenhuma solicitação no período.') };
    const cor = corDestino(x.c);
    const links: { source: string; target: string; value: number }[] = [];
    for (const g of gs) for (const s of DESTINOS) { const v = MEDIDAS[cfg.medida].calc(g.linhas.filter(l => destino(l) === s)); if (v > 0) links.push({ source: g.nome, target: s, value: v }); }
    return {
      opcao: {
        ...base(x),
        tooltip: dica(x, { trigger: 'item', formatter: (p: { dataType: string; data: { source: string; target: string }; name: string; value: number }) => p.dataType === 'edge' ? `<b>${esc(p.data.source)} → ${esc(p.data.target)}</b><br>${formatar(cfg.medida, p.value)}` : `<b>${esc(p.name)}</b><br>${formatar(cfg.medida, p.value)}` }),
        series: [{
          type: 'sankey', left: x.m ? 2 : 4, right: x.m ? 2 : x.e ? 68 : 92, top: x.m ? 2 : 6, bottom: x.m ? 2 : 6, nodeWidth: x.m ? 5 : 12, nodeGap: x.m ? 3 : 8, draggable: false, layoutIterations: 32,
          data: [...gs.map((g, k) => ({ name: g.nome, itemStyle: { color: x.c.paleta[k % x.c.paleta.length] } })), ...DESTINOS.filter(s => links.some(l => l.target === s)).map(s => ({ name: s, itemStyle: { color: cor[s] } }))],
          links, label: { show: !x.m, color: x.c.tinta, fontSize: x.e ? 10 : 11, width: x.e ? 68 : 110, overflow: 'truncate' }, lineStyle: { color: 'gradient', curveness: .5, opacity: .28 }, itemStyle: { borderWidth: 0 },
          emphasis: { focus: 'adjacency', lineStyle: { opacity: .6 } },
        }],
      },
      clique: p => (p.dataType === 'node' && gs.some(g => g.nome === p.name) ? filtroDe('departamento', p.name) : null),
    };
  },

  kpi: (rows, cfg, x) => {
    const v = MEDIDAS[cfg.medida].calc(rows);
    const d = agrupar(rows, 'tempo', cfg.medida, x);
    const n = Math.min(5, Math.floor(d.length / 2)) || 1;
    const ini = soma(d.slice(0, n), g => g.valor) / n;
    const fim = soma(d.slice(-n), g => g.valor) / n;
    const sobe = fim >= ini;
    const bom = sobe === !['gasto', 'prazo', 'reprovacao', 'ticket'].includes(cfg.medida);
    return {
      opcao: {
        ...base(x), grid: { left: 0, right: 0, top: x.m ? '46%' : '52%', bottom: 0 },
        xAxis: { type: 'category', show: false, boundaryGap: false, data: d.map(g => g.nome) }, yAxis: { type: 'value', show: false, scale: true },
        tooltip: dica(x, { trigger: 'axis', valueFormatter: fmtTip(cfg.medida) }),
        graphic: [
          { type: 'text', left: x.m ? 2 : 4, top: x.m ? 0 : 2, style: { text: formatar(cfg.medida, v), fill: x.c.tinta, fontSize: x.m ? 15 : x.e ? 24 : 30, fontWeight: 700, fontFamily: FONTE } },
          ...(x.m || d.length < 2 ? [] : [{ type: 'text' as const, left: 4, top: x.e ? 34 : 42, style: { text: `${sobe ? '▲ subindo' : '▼ caindo'} no fim do período`, fill: bom ? x.c.sucesso : x.c.atencao, fontSize: x.e ? 11 : 12, fontWeight: 600, fontFamily: FONTE } }]),
        ],
        series: [{ type: 'line', name: MEDIDAS[cfg.medida].rotulo, data: d.map(g => g.valor), smooth: .4, showSymbol: false, lineStyle: { width: 2, color: x.c.primario }, areaStyle: { color: gradiente(x.c.primario, .3) } }],
      },
    };
  },

  gauge: (rows, _cfg, x) => {
    const teto = x.tetoMensal * x.i.meses;
    if (!teto) return { opcao: vazio(x, 'Sem orçamento cadastrado nas filiais.') };
    const gasto = MEDIDAS.gasto.calc(rows);
    const agora = Math.min(Date.now(), x.i.fim.getTime());
    const passou = Math.max(1, agora - x.i.inicio.getTime());
    const proj = (gasto / passou) * (x.i.fim.getTime() - x.i.inicio.getTime());
    const p = (proj / teto) * 100;
    const cor = p > 100 ? x.c.erro : p > 90 ? x.c.atencao : x.c.sucesso;
    return {
      opcao: {
        ...base(x),
        series: [{
          type: 'gauge', startAngle: 205, endAngle: -25, min: 0, max: 150, radius: x.m ? '98%' : '92%', center: ['50%', x.m ? '62%' : '58%'],
          axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, pointer: { show: false }, anchor: { show: false },
          progress: { show: true, width: x.m ? 6 : 14, roundCap: true, itemStyle: { color: cor } },
          axisLine: { roundCap: true, lineStyle: { width: x.m ? 6 : 14, color: [[100 / 150, x.c.neutro], [1, hexA(x.c.erro, .18)]] } },
          title: { show: !x.m, offsetCenter: [0, '30%'], color: x.c.tinta2, fontSize: 11.5 },
          detail: { valueAnimation: x.anim, offsetCenter: [0, x.m ? '-4%' : '0%'], formatter: (v: number) => `${Math.round(v)}%`, color: x.c.tinta, fontSize: x.m ? 14 : x.e ? 22 : 28, fontFamily: FONTE, fontWeight: 700 },
          data: [{ value: Math.round(p), name: 'do orçamento' }],
        }],
        graphic: x.m ? [] : [{ type: 'text', left: 'center', bottom: 2, style: { text: `Projeção ${eixo('gasto', proj)} · orçamento ${eixo('gasto', teto)}`, fill: x.c.tinta2, fontSize: x.e ? 10 : 11.5, fontFamily: FONTE } }],
      },
    };
  },

  ring: (rows, cfg, x) => {
    const v = MEDIDAS[cfg.medida].calc(rows);
    return {
      opcao: {
        ...base(x),
        series: [{
          type: 'gauge', startAngle: 90, endAngle: -270, min: 0, max: 100, radius: x.m ? '96%' : '86%', center: ['50%', '50%'], pointer: { show: false },
          progress: { show: true, overlap: false, roundCap: true, clip: false, width: x.m ? 6 : 14, itemStyle: { color: x.c.primario } },
          axisLine: { lineStyle: { width: x.m ? 6 : 14, color: [[1, x.c.neutro]] } }, splitLine: { show: false }, axisTick: { show: false }, axisLabel: { show: false },
          title: { show: !x.m, offsetCenter: [0, '28%'], color: x.c.tinta2, fontSize: 12 },
          detail: { offsetCenter: [0, x.m ? '0%' : '-6%'], formatter: (n: number) => `${num(n, 1)}%`, color: x.c.tinta, fontSize: x.m ? 12 : x.e ? 20 : 26, fontFamily: FONTE, fontWeight: 700, valueAnimation: x.anim },
          data: [{ value: Math.round(v * 10) / 10, name: MEDIDAS[cfg.medida].rotulo }],
        }],
      },
    };
  },
};

function serie(rows: LinhaPainel[], cfg: ConfigGrafico, x: Contexto, area: boolean): Bruto {
  const dim = cfg.dim === 'semana' ? 'semana' : 'tempo';
  const d = agrupar(rows, dim, cfg.medida, x);
  const porMes = dim === 'tempo' && eixoTempo(x.i).porMes;
  return {
    opcao: {
      ...base(x), grid: grade(x), tooltip: dica(x, { trigger: 'axis', valueFormatter: fmtTip(cfg.medida) }),
      xAxis: eixoCat(x, d.map(g => g.nome), { boundaryGap: false }), yAxis: eixoVal(x, cfg.medida),
      series: [{
        type: 'line', name: MEDIDAS[cfg.medida].rotulo, data: d.map(g => g.valor), smooth: .35, showSymbol: false, symbolSize: 7,
        lineStyle: { width: x.m ? 1.5 : 2.5, color: x.c.primario }, itemStyle: { color: x.c.primario }, areaStyle: area ? { color: gradiente(x.c.primario, .35) } : undefined,
      }],
    },
    clique: p => filtroDe('tempo', p.name, porMes),
  };
}

function pizza(rows: LinhaPainel[], cfg: ConfigGrafico, x: Contexto, tipo: 'pie' | 'donut' | 'rose'): Bruto {
  const d = comOutros(agrupar(rows, cfg.dim!, cfg.medida, x), 6).filter(g => g.valor > 0);
  if (!d.length) return { opcao: vazio(x, 'Nada neste recorte.') };
  const raio = tipo === 'pie'
    ? [0, x.m ? '88%' : x.e ? '64%' : '70%']
    : tipo === 'donut'
      ? [x.m ? '50%' : x.e ? '42%' : '52%', x.m ? '88%' : x.e ? '66%' : '76%']
      : [x.m ? '10%' : '14%', x.m ? '92%' : x.e ? '68%' : '78%'];
  return {
    opcao: {
      ...base(x),
      tooltip: dica(x, { trigger: 'item', formatter: (p: { marker: string; name: string; value: number; percent: number }) => `${p.marker}<b>${esc(p.name)}</b><br>${formatar(cfg.medida, p.value)} · ${num(p.percent, 1)}%` }),
      legend: x.m
        ? { show: false }
        : x.e
          ? { type: 'scroll', orient: 'horizontal', bottom: 0, left: 'center', icon: 'circle', itemWidth: 8, itemHeight: 8, itemGap: 8, pageTextStyle: { color: x.c.tinta2 }, textStyle: { color: x.c.tinta2, fontSize: 10.5, width: 84, overflow: 'truncate' } }
          : { type: 'scroll', orient: 'vertical', right: 0, top: 'middle', icon: 'circle', itemWidth: 8, itemHeight: 8, itemGap: 9, pageTextStyle: { color: x.c.tinta2 }, textStyle: { color: x.c.tinta2, fontSize: 11, width: 120, overflow: 'truncate' } },
      series: [{
        type: 'pie', radius: raio, center: [x.m || x.e ? '50%' : '34%', x.e && !x.m ? '41%' : '52%'], roseType: tipo === 'rose' ? 'area' : undefined,
        data: d.map(g => ({ name: g.nome, value: g.valor, itemStyle: opac(x, cfg.dim, g.nome) })),
        itemStyle: { borderColor: x.c.superficie, borderWidth: x.m ? 1 : 2, borderRadius: tipo === 'donut' ? 5 : 3 },
        label: tipo === 'donut' ? { show: false, position: 'center' } : { show: false }, labelLine: { show: false },
        emphasis: {
          scale: !x.m, scaleSize: 6,
          label: tipo === 'donut' && !x.m ? {
            show: true, formatter: (p: { percent: number; name: string }) => `{v|${num(p.percent, 1)}%}\n{n|${p.name}}`,
            rich: { v: { fontSize: 22, fontWeight: 700, color: x.c.tinta, fontFamily: FONTE }, n: { fontSize: 12, color: x.c.tinta2, padding: [4, 0, 0, 0], width: 120, overflow: 'truncate' } },
          } : { show: false },
        },
      }],
    },
    clique: p => filtroDe(cfg.dim, p.name),
  };
}

function hierarquia(rows: LinhaPainel[], medida: Medida, x: Contexto) {
  return agrupar(rows, 'filial', medida, x).filter(f => f.valor > 0).map(f => ({
    name: f.nome, value: f.valor,
    children: agrupar(f.linhas, 'departamento', medida, x).filter(d => d.valor > 0).map(d => ({ name: d.nome, value: d.valor })),
  }));
}

function cliqueArvore(p: { treePathInfo?: { name: string }[] }): Filtro | null {
  const c = (p.treePathInfo ?? []).slice(1);
  return c.length === 1 ? { dim: 'filial', valor: c[0].name } : c.length === 2 ? { dim: 'departamento', valor: c[1].name } : null;
}

function animacoes(): boolean {
  return !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('sem-animacao');
}

export function montarGrafico(cfg: ConfigGrafico, ctx: ContextoGrafico, mini: boolean, estreito = false): Montado {
  const i = intervalo(cfg.periodo ?? ctx.periodo);
  const x: Contexto = { i, cats: ctx.categorias, c: lerCores(), m: mini, e: !mini && estreito, anim: !mini && animacoes(), filtros: ctx.filtros, tetoMensal: ctx.tetoMensal };
  try {
    const def = TIPO.get(cfg.tipo);
    if (!def) return { opcao: vazio(x, 'Tipo de gráfico desconhecido.') };
    const medida = def.medidas && !def.medidas.includes(cfg.medida) ? def.pad.medida : cfg.medida;
    const dim = def.dims ? (cfg.dim && def.dims.includes(cfg.dim) ? cfg.dim : def.pad.dim) : def.pad.dim;
    const c = { ...cfg, medida, dim };
    return B[cfg.tipo](daMedida(ctx.linhas, medida, i), c, x, ctx.linhas) as Montado;
  } catch (e) {
    console.error(e);
    return { opcao: vazio(x, 'Não foi possível montar este gráfico.') };
  }
}
