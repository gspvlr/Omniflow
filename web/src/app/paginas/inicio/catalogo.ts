import { NomeIcone } from '../../shared/icone';

export type GrupoWidget = 'Números' | 'Listas' | 'Gráficos';

export interface Widget {
  chave: string;
  titulo: string;
  dica: string;
  icone: NomeIcone;
  grupo: GrupoWidget;
  largura: number;
  altura: number;
}

export interface Bloco {
  chave: string;
  largura: number;
  altura: number;
}

export const LARGURAS = [3, 4, 6, 8, 12];
export const ALTURAS = [1, 2, 3];

export const WIDGETS: Widget[] = [
  { chave: 'abertas', titulo: 'Em andamento', dica: 'Solicitações abertas e quantas são urgentes', icone: 'caixa', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'aprovar', titulo: 'Em aprovação', dica: 'Solicitações paradas esperando um aprovador', icone: 'check', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'atrasadas', titulo: 'Prazos vencidos', dica: 'Abertas com a data de necessidade já passada', icone: 'relogio', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'comprado', titulo: 'Comprado no mês', dica: 'Soma das ordens de compra emitidas neste mês', icone: 'moeda', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'hoje', titulo: 'Para hoje', dica: 'O que espera uma ação sua agora', icone: 'alerta', grupo: 'Listas', largura: 6, altura: 2 },
  { chave: 'prazos', titulo: 'Prazos da semana', dica: 'O que precisa chegar nos próximos 7 dias', icone: 'calendario', grupo: 'Listas', largura: 3, altura: 2 },
  { chave: 'atalhos', titulo: 'Seus atalhos', dica: 'Até 5 telas a um clique', icone: 'estrela', grupo: 'Listas', largura: 3, altura: 2 },
  { chave: 'ultimas', titulo: 'Últimas solicitações', dica: 'As mais recentes que você acompanha', icone: 'lista', grupo: 'Listas', largura: 4, altura: 2 },
  { chave: 'ordens', titulo: 'Últimas ordens de compra', dica: 'Ordens emitidas e a resposta do fornecedor', icone: 'arquivo', grupo: 'Listas', largura: 4, altura: 2 },
  { chave: 'calendario', titulo: 'Calendário de necessidades', dica: 'Dias com entregas esperadas no mês', icone: 'calendario', grupo: 'Listas', largura: 4, altura: 2 },
  { chave: 'etapas', titulo: 'Por etapa', dica: 'Quantas solicitações há em cada etapa do fluxo', icone: 'grafico', grupo: 'Gráficos', largura: 6, altura: 2 },
  { chave: 'departamentos', titulo: 'Gasto por departamento', dica: 'Ordens do mês por departamento, contra o orçamento', icone: 'camadas', grupo: 'Gráficos', largura: 6, altura: 2 },
  { chave: 'fornecedores', titulo: 'Maiores fornecedores', dica: 'Quem mais recebeu ordens de compra no mês', icone: 'caminhao', grupo: 'Gráficos', largura: 4, altura: 2 },
];

export const PORCHAVE = new Map(WIDGETS.map(w => [w.chave, w]));

export const PADRAO: Bloco[] = ['abertas', 'aprovar', 'atrasadas', 'comprado', 'hoje', 'prazos', 'atalhos', 'etapas', 'departamentos']
  .map(chave => ({ chave, largura: PORCHAVE.get(chave)!.largura, altura: PORCHAVE.get(chave)!.altura }));

export function validar(salvo: unknown): Bloco[] | null {
  if (!Array.isArray(salvo)) return null;
  const vistos = new Set<string>();
  const blocos = salvo
    .filter((b): b is Bloco => !!b && typeof b.chave === 'string' && PORCHAVE.has(b.chave) && !vistos.has(b.chave) && !!vistos.add(b.chave))
    .map(b => ({ chave: b.chave, largura: LARGURAS.includes(b.largura) ? b.largura : PORCHAVE.get(b.chave)!.largura, altura: ALTURAS.includes(b.altura) ? b.altura : PORCHAVE.get(b.chave)!.altura }));
  return blocos;
}

export function linhasDe(blocos: Bloco[], colunas = 12): number {
  const ocupado: boolean[][] = [];
  const livre = (l: number, c: number, w: number, h: number) => {
    for (let r = l; r < l + h; r++) for (let k = c; k < c + w; k++) if (ocupado[r]?.[k]) return false;
    return true;
  };
  let maior = 0;
  for (const b of blocos) {
    const w = Math.min(b.largura, colunas);
    for (let l = 0; ; l++) {
      const c = Array.from({ length: colunas - w + 1 }, (_, i) => i).find(i => livre(l, i, w, b.altura));
      if (c === undefined) continue;
      for (let r = l; r < l + b.altura; r++) for (let k = c; k < c + w; k++) (ocupado[r] ??= [])[k] = true;
      maior = Math.max(maior, l + b.altura);
      break;
    }
  }
  return maior;
}
