import { Prioridade, SolicitacaoResumo } from '../../core/modelos';
import { NomeIcone } from '../../shared/icone';
import { etapaDe, etapasSolicitacao, IdEtapa } from '../../shared/situacoes';
import type { ColunaQuadro } from './quadro-solicitacoes';

const ABERTAS = ['C', 'Q', 'S', 'E', 'A'];
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function prazoDe(s: SolicitacaoResumo): { texto: string; atrasada: boolean } | null {
  if (!ABERTAS.includes(s.situacao) || !s.dataNecessidade) return null;
  const hoje = new Date();
  const [a, m, d] = s.dataNecessidade.slice(0, 10).split('-').map(Number);
  const dias = Math.round((new Date(a, m - 1, d).getTime() - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()) / 86400000);
  if (dias < 0) return { texto: `atrasada há ${-dias} ${dias === -1 ? 'dia' : 'dias'}`, atrasada: true };
  if (dias === 0) return { texto: 'vence hoje', atrasada: false };
  if (dias === 1) return { texto: 'vence amanhã', atrasada: false };
  return null;
}

export function valorTexto(s: SolicitacaoResumo): string {
  if (s.valorEscolhido !== null) return moeda.format(s.valorEscolhido);
  if (s.quantidadePropostas > 0) return `${s.quantidadePropostas} ${s.quantidadePropostas === 1 ? 'proposta' : 'propostas'}`;
  return 'Sem propostas';
}

export function diasNaEtapa(s: SolicitacaoResumo): number {
  return Math.max(0, Math.floor((Date.now() - new Date(s.dataEtapa ?? s.dataEnvio ?? s.dataCriacao).getTime()) / 86400000));
}

export function textoDias(dias: number): string {
  return dias === 0 ? 'desde hoje' : `${dias} ${dias === 1 ? 'dia' : 'dias'} na etapa`;
}

export function idade(s: SolicitacaoResumo): string {
  const dias = Math.floor((Date.now() - new Date(s.dataCriacao).getTime()) / 86400000);
  return dias === 0 ? 'Criada hoje' : `Criada há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

export function alertaCard(s: SolicitacaoResumo): { tom: 'erro' | 'atencao' | 'acao'; texto: string; icone: NomeIcone } | null {
  if (s.situacao === 'S') return { tom: 'acao', texto: 'Escolha a proposta', icone: 'balanca' };
  if (s.situacao === 'X') return { tom: 'erro', texto: 'Reprovada na aprovação', icone: 'alerta' };
  const p = prazoDe(s);
  if (p?.atrasada) return { tom: 'erro', texto: `Prazo ${p.texto}`, icone: 'relogio' };
  if (p) return { tom: 'atencao', texto: `Prazo ${p.texto}`, icone: 'relogio' };
  return null;
}

const rotulosHistorico: Record<string, string> = {
  CRIACAO: 'Criada',
  ALTERACAO: 'Editada',
  ENVIO: 'Enviada para cotação',
  ASSUMIDA: 'Comprador assumiu a cotação',
  DEVOLVIDA_FILA: 'Devolvida à fila de cotação',
  PROPOSTA_INCLUIDA: 'Proposta incluída',
  PROPOSTA_ALTERADA: 'Proposta alterada',
  PROPOSTA_EXCLUIDA: 'Proposta excluída',
  PROPOSTAS_ENVIADAS: 'Propostas enviadas para escolha',
  MAIS_COTACOES: 'Pedido de mais cotações',
  ENVIO_APROVACAO: 'Enviada para aprovação',
  APROVACAO: 'Aprovada',
  REPROVACAO: 'Reprovada',
  PUXADA_DE_VOLTA: 'Retirada da aprovação',
  REABERTA: 'Escolha reaberta',
  OC_EMITIDA: 'Ordem de compra emitida',
  CANCELAMENTO: 'Cancelada',
};

const historicosComDetalhe = ['DEVOLVIDA_FILA', 'MAIS_COTACOES', 'APROVACAO', 'REPROVACAO', 'OC_EMITIDA', 'CANCELAMENTO'];

export function rotuloHistorico(acao: string): string {
  return rotulosHistorico[acao] ?? acao;
}

export function historicoComDetalhe(acao: string): boolean {
  return historicosComDetalhe.includes(acao);
}

export const prioridades: Record<Prioridade, string> = { BAIXA: 'Baixa', NORMAL: 'Normal', ALTA: 'Alta', URGENTE: 'Urgente' };

const TRINTA_DIAS = 30 * 86400000;

export function colunasDoFunil(lista: SolicitacaoResumo[], ids?: IdEtapa[]): ColunaQuadro[] {
  const limite = Date.now() - TRINTA_DIAS;
  return etapasSolicitacao.filter(e => !ids || ids.includes(e.id)).map(e => ({
    ...e,
    itens: lista.filter(s => etapaDe(s) === e.id && (!e.final || new Date(s.dataConclusao ?? s.dataEtapa ?? s.dataCriacao).getTime() >= limite)),
  }));
}
