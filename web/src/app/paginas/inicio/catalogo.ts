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
  x: number;
  y: number;
}

export function limitar(largura: number, altura: number): { largura: number; altura: number } {
  return { largura: Math.min(12, Math.max(2, Math.round(largura) || 2)), altura: Math.min(6, Math.max(1, Math.round(altura) || 1)) };
}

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

const colide = (a: Bloco, b: Bloco) => a.x < b.x + b.largura && b.x < a.x + a.largura && a.y < b.y + b.altura && b.y < a.y + a.altura;
const ordenar = (blocos: Bloco[]) => [...blocos].sort((a, b) => a.y - b.y || a.x - b.x);

export function encaixar(blocos: Bloco[], novo: Omit<Bloco, 'x' | 'y'>): Bloco {
  for (let y = 0; ; y++) {
    for (let x = 0; x <= 12 - novo.largura; x++) {
      const candidato = { ...novo, x, y };
      if (!blocos.some(b => colide(b, candidato))) return candidato;
    }
  }
}

export function resolver(blocos: Bloco[], fixo?: Bloco): Bloco[] {
  const postos: Bloco[] = fixo ? [fixo] : [];
  for (const b of ordenar(blocos.filter(x => x.chave !== fixo?.chave))) {
    let y = b.y;
    while (postos.some(p => colide(p, { ...b, y }))) y++;
    postos.push({ ...b, y });
  }
  const assentados: Bloco[] = [];
  for (const b of ordenar(postos)) {
    let y = b.y;
    while (y > 0 && !assentados.some(p => colide(p, { ...b, y: y - 1 }))) y--;
    assentados.push({ ...b, y });
  }
  return assentados;
}

export const PADRAO: Bloco[] = ['abertas', 'aprovar', 'atrasadas', 'comprado', 'hoje', 'prazos', 'atalhos', 'etapas', 'departamentos']
  .reduce<Bloco[]>((lista, chave) => [...lista, encaixar(lista, { chave, largura: PORCHAVE.get(chave)!.largura, altura: PORCHAVE.get(chave)!.altura })], []);

export function validar(salvo: unknown): Bloco[] | null {
  if (!Array.isArray(salvo)) return null;
  const vistos = new Set<string>();
  const validos = salvo.filter((b): b is Bloco => !!b && typeof b.chave === 'string' && PORCHAVE.has(b.chave) && !vistos.has(b.chave) && !!vistos.add(b.chave));
  const blocos = validos.map(b => ({ chave: b.chave, ...limitar(Number(b.largura) || PORCHAVE.get(b.chave)!.largura, Number(b.altura) || PORCHAVE.get(b.chave)!.altura), x: b.x, y: b.y }));
  const comPosicao = blocos.every(b => Number.isInteger(b.x) && Number.isInteger(b.y) && b.x >= 0 && b.y >= 0 && b.x + b.largura <= 12);
  return resolver(comPosicao ? blocos : blocos.reduce<Bloco[]>((lista, b) => [...lista, encaixar(lista, b)], []));
}

export function linhasDe(blocos: Bloco[]): number {
  return Math.max(0, ...blocos.map(b => b.y + b.altura));
}