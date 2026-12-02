import { Bloco, montar, Tamanho } from '../../shared/grade-blocos';
import { NomeIcone } from '../../shared/icone';
import { ConfigGrafico, configPadrao, TIPO, TipoGrafico } from './graficos-painel';

export type GrupoElemento = 'Indicadores' | 'Comparação' | 'Evolução' | 'Fluxo' | 'Listas';

export interface Elemento {
  chave: string;
  titulo: string;
  dica: string;
  icone: NomeIcone;
  grupo: GrupoElemento;
  largura: number;
  altura: number;
  diretoria?: boolean;
}

export const GRUPOS: GrupoElemento[] = ['Indicadores', 'Comparação', 'Evolução', 'Fluxo', 'Listas'];

export const ELEMENTOS: Elemento[] = [
  { chave: 'gasto', titulo: 'Gasto no período', dica: 'Ordens de compra emitidas no período, contra o período anterior', icone: 'moeda', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'orcamento', titulo: 'Uso do orçamento', dica: 'Gasto contra o orçamento mensal das filiais no período', icone: 'grafico', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'economia', titulo: 'Economia na cotação', dica: 'Média das propostas menos a proposta escolhida', icone: 'economia', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'ticket', titulo: 'Ticket médio de OC', dica: 'Valor médio das ordens emitidas no período', icone: 'arquivo', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'leadtime', titulo: 'Do pedido à OC', dica: 'Dias, em média, entre o envio da solicitação e a emissão da OC', icone: 'relogio', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'aprovacao', titulo: 'Tempo de aprovação', dica: 'Horas, em média, entre o envio para aprovação e a decisão', icone: 'check', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'reprovacao', titulo: 'Taxa de reprovação', dica: 'Reprovações sobre as decisões do período', icone: 'alerta', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'abertas', titulo: 'Em andamento', dica: 'Solicitações que ainda não viraram OC nem foram encerradas', icone: 'caixa', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'areceber', titulo: 'A receber', dica: 'Ordens emitidas que ainda não chegaram', icone: 'caminhao', grupo: 'Indicadores', largura: 3, altura: 1 },
  { chave: 'departamentos', titulo: 'Departamentos × orçamento', dica: 'Gasto de cada departamento contra o orçamento do período', icone: 'camadas', grupo: 'Comparação', largura: 6, altura: 2 },
  { chave: 'filiais', titulo: 'Filiais × orçamento', dica: 'Gasto, ano passado, orçamento e uso por filial', icone: 'predio', grupo: 'Comparação', largura: 7, altura: 2, diretoria: true },
  { chave: 'categorias', titulo: 'Gasto por categoria', dica: 'Para onde vai o dinheiro, pelos itens comprados', icone: 'etiqueta', grupo: 'Comparação', largura: 4, altura: 2 },
  { chave: 'fornecedores', titulo: 'Maiores fornecedores', dica: 'Quem mais recebeu ordens no período', icone: 'caminhao', grupo: 'Comparação', largura: 4, altura: 2 },
  { chave: 'compradores', titulo: 'Ranking de compradores', dica: 'OCs, valor, economia e prazo de cada comprador', icone: 'usuarios', grupo: 'Comparação', largura: 6, altura: 2 },
  { chave: 'tendencia', titulo: 'Tendência mês a mês', dica: 'Gasto dos últimos 12 meses contra o mesmo mês do ano anterior', icone: 'grafico', grupo: 'Evolução', largura: 6, altura: 2 },
  { chave: 'etapas', titulo: 'Tempo em cada etapa', dica: 'Quanto tempo, em média, a solicitação passa em cada etapa', icone: 'relogio', grupo: 'Fluxo', largura: 4, altura: 2 },
  { chave: 'cascata', titulo: 'Do solicitado ao recebido', dica: 'O que foi pedido, o que caiu no caminho e o que chegou', icone: 'funil', grupo: 'Fluxo', largura: 5, altura: 2, diretoria: true },
  { chave: 'funil', titulo: 'Funil por etapa', dica: 'Solicitações em andamento em cada etapa', icone: 'funil', grupo: 'Fluxo', largura: 4, altura: 2 },
  { chave: 'paradas', titulo: 'Solicitações paradas', dica: 'Há mais tempo sem mudar de etapa', icone: 'relogio', grupo: 'Listas', largura: 6, altura: 2 },
  { chave: 'maiores', titulo: 'Maiores compras', dica: 'As ordens de maior valor no período', icone: 'arquivo', grupo: 'Listas', largura: 6, altura: 2 },
];

export const ELEMENTO = new Map(ELEMENTOS.map(e => [e.chave, e]));

const tamanho = (c: string) => ELEMENTO.get(c)!;

export interface Visao {
  id: string;
  nome: string;
  blocos: Bloco[];
  graficos?: Record<string, ConfigGrafico>;
  origem?: string;
}

export function tamanhoGrafico(cfg: ConfigGrafico | undefined): Tamanho | undefined {
  const t = cfg && TIPO.get(cfg.tipo);
  return t ? { largura: t.largura, altura: t.altura } : undefined;
}

function modeloGrafico(id: string, nome: string, itens: (string | [TipoGrafico, Partial<ConfigGrafico>, number?, number?])[]): Visao {
  const graficos: Record<string, ConfigGrafico> = {};
  const chaves = itens.map((it, k) => {
    if (typeof it === 'string') return it;
    const [tipo, extra, largura, altura] = it;
    const chave = `g-${id}-${k}`;
    graficos[chave] = { ...configPadrao(tipo), ...extra };
    return largura ? ([chave, largura, altura ?? 2] as [string, number, number]) : chave;
  });
  return { id, nome, graficos, blocos: montar(chaves, c => (c.startsWith('g-') ? tamanhoGrafico(graficos[c])! : tamanho(c))) };
}

export const MODELOS: (Visao & { diretoria?: boolean })[] = [
  {
    id: 'gestao', nome: 'Gestão',
    blocos: montar(['gasto', 'orcamento', 'economia', 'leadtime', 'departamentos', 'tendencia', 'categorias', 'fornecedores', 'etapas', 'compradores', 'paradas'], tamanho),
  },
  {
    id: 'diretoria', nome: 'Diretoria', diretoria: true,
    blocos: montar(['gasto', 'orcamento', 'economia', 'reprovacao', 'filiais', 'cascata', ['tendencia', 12, 2], 'categorias', ['maiores', 8, 2]], tamanho),
  },
  modeloGrafico('fluxo', 'Fluxo', [
    ['kpi', { medida: 'solicitacoes', titulo: 'Solicitações no período' }],
    ['kpi', { medida: 'prazo', titulo: 'Dias até a OC' }],
    ['ring', { medida: 'reprovacao', titulo: 'Reprovação' }],
    ['ring', { medida: 'economiaPct', titulo: 'Economia na cotação' }],
    ['funnel', { titulo: 'Das solicitações às entregas' }, 4, 3],
    ['sankey', { titulo: 'Para onde foram as solicitações' }, 8, 3],
    ['stack', { titulo: 'Situação por departamento' }, 6, 2],
    ['heatmap', { titulo: 'Quando as solicitações chegam' }, 6, 2],
  ]),
  modeloGrafico('gastos', 'Gastos', [
    ['kpi', { medida: 'gasto', titulo: 'Gasto no período' }],
    ['gauge', { titulo: 'Orçamento na projeção' }],
    ['kpi', { medida: 'ticket', titulo: 'Ticket médio' }],
    ['kpi', { medida: 'economia', titulo: 'Economia' }],
    ['area', { medida: 'gasto', titulo: 'Gasto no período' }, 8, 2],
    ['donut', { medida: 'gasto', dim: 'categoria', titulo: 'Gasto por categoria' }, 4, 2],
    ['treemap', { titulo: 'Filiais e departamentos' }, 6, 3],
    ['waterfall', { titulo: 'O que mudou no gasto' }, 6, 3],
    ['bubble', { titulo: 'Fornecedores' }, 6, 2],
    ['boxplot', { titulo: 'Valor das OCs por departamento' }, 6, 2],
  ]),
];
