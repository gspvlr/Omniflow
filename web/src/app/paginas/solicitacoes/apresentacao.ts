import { SolicitacaoResumo } from '../../core/modelos';
import { NomeIcone } from '../../shared/icone';

const ABERTAS = ['R', 'C', 'Q', 'S', 'E', 'A'];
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
