import { etapaDe, etapasSolicitacao } from '../../shared/situacoes';

export interface LinhaPainel {
  id: number;
  numero: number;
  titulo: string;
  situacao: string;
  prioridade: string;
  idFilial: number;
  filial: string;
  idDepartamento: number;
  departamento: string;
  idSolicitante: number;
  solicitante: string;
  idComprador: number | null;
  comprador: string | null;
  idCategoria: number | null;
  dataCriacao: string;
  dataEnvio: string | null;
  dataAssumida: string | null;
  dataPropostas: string | null;
  dataEnvioAprovacao: string | null;
  dataDecisao: string | null;
  dataConclusao: string | null;
  dataEtapa: string | null;
  reprovacoes: number;
  quantidadePropostas: number;
  valorEscolhido: number | null;
  maiorProposta: number | null;
  mediaPropostas: number | null;
  idOrdem: number | null;
  numeroOrdem: number | null;
  situacaoOrdem: string | null;
  idFornecedor: number | null;
  fornecedor: string | null;
  valorOrdem: number | null;
  dataEmissao: string | null;
  dataRecebimento: string | null;
}

export interface Orcamento {
  id: number;
  nome: string;
  orcamentoMensal: number | null;
}

export interface DadosPainel {
  diretoria: boolean;
  solicitacoes: LinhaPainel[];
  itens: { idSolicitacao: number; idCategoria: number | null; valor: number }[];
  filiais: Orcamento[];
  departamentos: Orcamento[];
  categorias: { id: number; nome: string }[];
}

export type Periodo = 'mes' | 'tri' | 'sem' | 'ano' | '12m';

export const PERIODOS: { id: Periodo; rotulo: string }[] = [
  { id: 'mes', rotulo: 'Este mês' },
  { id: 'tri', rotulo: 'Este trimestre' },
  { id: 'sem', rotulo: 'Este semestre' },
  { id: 'ano', rotulo: 'Este ano' },
  { id: '12m', rotulo: 'Últimos 12 meses' },
];

export interface Intervalo {
  inicio: Date;
  fim: Date;
  antes: { inicio: Date; fim: Date };
  anoPassado: { inicio: Date; fim: Date };
  meses: number;
}

export function intervalo(p: Periodo, hoje = new Date()): Intervalo {
  const a = hoje.getFullYear();
  const m = hoje.getMonth();
  const inicioMes = { mes: m, tri: m - (m % 3), sem: m < 6 ? 0 : 6, ano: 0, '12m': m - 11 }[p];
  const inicio = new Date(a, inicioMes, 1);
  const fim = new Date(a, m + 1, 1);
  const meses = m - inicioMes + 1;
  const deslocar = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);
  return {
    inicio, fim, meses,
    antes: { inicio: deslocar(inicio, -meses), fim: inicio },
    anoPassado: { inicio: deslocar(inicio, -12), fim: deslocar(fim, -12) },
  };
}

const dentro = (data: string | null, i: { inicio: Date; fim: Date }) => {
  if (!data) return false;
  const t = new Date(data).getTime();
  return t >= i.inicio.getTime() && t < i.fim.getTime();
};

export const emitida = (l: LinhaPainel) => !!l.idOrdem && l.situacaoOrdem !== 'X';
export const emitidaEm = (l: LinhaPainel, i: { inicio: Date; fim: Date }) => emitida(l) && dentro(l.dataEmissao, i);
export const criadaEm = (l: LinhaPainel, i: { inicio: Date; fim: Date }) => dentro(l.dataCriacao, i);
export const valorDe = (l: LinhaPainel) => (emitida(l) ? l.valorOrdem ?? 0 : l.valorEscolhido ?? 0);
export const ABERTAS = ['C', 'Q', 'S', 'E', 'A'];

export type Dimensao = 'filial' | 'departamento' | 'categoria' | 'fornecedor' | 'comprador' | 'solicitante' | 'etapa' | 'mes';

export const DIMENSOES: { id: Dimensao; rotulo: string }[] = [
  { id: 'filial', rotulo: 'Filial' },
  { id: 'departamento', rotulo: 'Departamento' },
  { id: 'categoria', rotulo: 'Categoria' },
  { id: 'solicitante', rotulo: 'Solicitante' },
  { id: 'fornecedor', rotulo: 'Fornecedor' },
  { id: 'comprador', rotulo: 'Comprador' },
  { id: 'etapa', rotulo: 'Etapa' },
  { id: 'mes', rotulo: 'Mês' },
];

export const MERGULHO: Dimensao[] = ['filial', 'departamento', 'categoria', 'solicitante', 'fornecedor'];

export interface Filtro {
  dim: Dimensao;
  valor: string;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function rotuloMes(chave: string): string {
  const [a, m] = chave.split('-').map(Number);
  return `${MESES[m - 1]}/${String(a).slice(2)}`;
}

export function chaveMes(data: string): string {
  return new Date(data).toLocaleDateString('sv-SE').slice(0, 7);
}

export function valorDaDimensao(l: LinhaPainel, dim: Dimensao, categorias: Map<number, string>): string {
  switch (dim) {
    case 'filial': return l.filial;
    case 'departamento': return l.departamento;
    case 'categoria': return (l.idCategoria && categorias.get(l.idCategoria)) || 'Sem categoria';
    case 'fornecedor': return l.fornecedor ?? 'Sem OC';
    case 'comprador': return l.comprador ?? 'Sem comprador';
    case 'solicitante': return l.solicitante;
    case 'etapa': return etapasSolicitacao.find(e => e.id === etapaDe(l))?.rotulo ?? l.situacao;
    case 'mes': return rotuloMes(chaveMes(l.dataEmissao ?? l.dataCriacao));
  }
}

export function aplicarFiltros(linhas: LinhaPainel[], filtros: Filtro[], categorias: Map<number, string>): LinhaPainel[] {
  return filtros.length ? linhas.filter(l => filtros.every(f => valorDaDimensao(l, f.dim, categorias) === f.valor)) : linhas;
}

export function soma<T>(lista: T[], valor: (x: T) => number): number {
  return lista.reduce((t, x) => t + valor(x), 0);
}

export function media(valores: number[]): number | null {
  return valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
}

export function horasEntre(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  const h = (new Date(b).getTime() - new Date(a).getTime()) / 3600000;
  return h >= 0 ? h : null;
}

export function variacao(atual: number, anterior: number): number | null {
  return anterior ? Math.round(((atual - anterior) / anterior) * 1000) / 10 : null;
}

export interface Barra {
  nome: string;
  valor: number;
  n: number;
  largura: number;
  meta?: number | null;
  marca?: number | null;
  estourou?: boolean;
}

export function agrupar(linhas: LinhaPainel[], chave: (l: LinhaPainel) => string, valor: (l: LinhaPainel) => number, limite = 8): Barra[] {
  const mapa = new Map<string, { valor: number; n: number }>();
  for (const l of linhas) {
    const k = chave(l);
    const g = mapa.get(k) ?? { valor: 0, n: 0 };
    g.valor += valor(l);
    g.n++;
    mapa.set(k, g);
  }
  const lista = [...mapa.entries()].map(([nome, g]) => ({ nome, ...g })).sort((a, b) => b.valor - a.valor || b.n - a.n).slice(0, limite);
  const maior = Math.max(1, ...lista.map(g => g.valor || g.n));
  return lista.map(g => ({ ...g, largura: ((g.valor || g.n) / maior) * 100 }));
}

export const ETAPAS_TEMPO: { rotulo: string; de: keyof LinhaPainel; ate: keyof LinhaPainel }[] = [
  { rotulo: 'Na fila', de: 'dataEnvio', ate: 'dataAssumida' },
  { rotulo: 'Cotação', de: 'dataAssumida', ate: 'dataPropostas' },
  { rotulo: 'Escolha', de: 'dataPropostas', ate: 'dataEnvioAprovacao' },
  { rotulo: 'Aprovação', de: 'dataEnvioAprovacao', ate: 'dataDecisao' },
  { rotulo: 'Emissão da OC', de: 'dataDecisao', ate: 'dataEmissao' },
  { rotulo: 'Entrega', de: 'dataEmissao', ate: 'dataRecebimento' },
];

export function textoDuracao(horas: number | null): string {
  if (horas === null) return '—';
  if (horas < 1) return `${Math.max(1, Math.round(horas * 60))} min`;
  if (horas < 48) return `${Math.round(horas)} h`;
  return `${Math.round((horas / 24) * 10) / 10} d`.replace('.', ',');
}
