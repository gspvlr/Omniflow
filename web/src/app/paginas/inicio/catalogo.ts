import { Bloco, montar } from '../../shared/grade-blocos';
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

export const WIDGETS: Widget[] = [
  { chave: 'abertas', titulo: 'Em andamento', dica: 'Solicitações abertas e quantas são urgentes', icone: 'caixa', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'aprovar', titulo: 'Em aprovação', dica: 'Solicitações paradas esperando um aprovador', icone: 'check', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'atrasadas', titulo: 'Prazos vencidos', dica: 'Abertas com a data de necessidade já passada', icone: 'relogio', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'comprado', titulo: 'Gasto no mês', dica: 'Soma das ordens de compra emitidas neste mês', icone: 'moeda', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'ticket', titulo: 'Ticket médio de OC', dica: 'Valor médio das ordens de compra do mês', icone: 'arquivo', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'economia', titulo: 'Economia da cotação', dica: 'Quanto a proposta escolhida ficou abaixo da maior proposta recebida', icone: 'economia', grupo: 'Números', largura: 3, altura: 1 },
  { chave: 'tarefas', titulo: 'Para hoje', dica: 'Suas tarefas do dia: atrasadas, pendentes e feitas', icone: 'check', grupo: 'Listas', largura: 6, altura: 2 },
  { chave: 'hoje', titulo: 'O que espera você', dica: 'Aprovações, escolhas e ordens que pedem uma ação sua', icone: 'alerta', grupo: 'Listas', largura: 4, altura: 2 },
  { chave: 'paradas', titulo: 'Lista de paradas', dica: 'Solicitações há mais tempo sem mudar de etapa', icone: 'relogio', grupo: 'Listas', largura: 3, altura: 2 },
  { chave: 'prazos', titulo: 'Prazos da semana', dica: 'O que precisa chegar nos próximos 7 dias', icone: 'calendario', grupo: 'Listas', largura: 3, altura: 2 },
  { chave: 'atalhos', titulo: 'Seus atalhos', dica: 'Até 5 telas a um clique', icone: 'estrela', grupo: 'Listas', largura: 3, altura: 2 },
  { chave: 'ultimas', titulo: 'Últimas solicitações', dica: 'As mais recentes que você acompanha', icone: 'lista', grupo: 'Listas', largura: 4, altura: 2 },
  { chave: 'ordens', titulo: 'Últimas ordens de compra', dica: 'Ordens emitidas e a resposta do fornecedor', icone: 'arquivo', grupo: 'Listas', largura: 4, altura: 2 },
  { chave: 'calendario', titulo: 'Calendário', dica: 'Prazos das solicitações e suas tarefas, mês a mês', icone: 'calendario', grupo: 'Listas', largura: 3, altura: 2 },
  { chave: 'etapas', titulo: 'Funil por etapa', dica: 'Quantas solicitações há em cada etapa do fluxo', icone: 'funil', grupo: 'Gráficos', largura: 4, altura: 2 },
  { chave: 'gastodia', titulo: 'Gasto por dia', dica: 'Ordens de compra emitidas em cada dia do mês', icone: 'grafico', grupo: 'Gráficos', largura: 4, altura: 2 },
  { chave: 'departamentos', titulo: 'Gasto por departamento', dica: 'Ordens do mês por departamento, contra o orçamento', icone: 'camadas', grupo: 'Gráficos', largura: 4, altura: 2 },
  { chave: 'fornecedores', titulo: 'Maiores fornecedores', dica: 'Quem mais recebeu ordens de compra no mês', icone: 'caminhao', grupo: 'Gráficos', largura: 4, altura: 2 },
];

export const PORCHAVE = new Map(WIDGETS.map(w => [w.chave, w]));

export const PADRAO: Bloco[] = montar(['abertas', 'comprado', 'ticket', 'economia', 'tarefas', 'calendario', 'paradas', 'etapas', 'gastodia', 'departamentos'], c => PORCHAVE.get(c)!);
