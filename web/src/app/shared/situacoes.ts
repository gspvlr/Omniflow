import { Component, computed, input } from '@angular/core';

type Tom = 'neutro' | 'ciano' | 'lavanda' | 'sucesso' | 'erro';

export const situacoesSolicitacao: Record<string, { rotulo: string; tom: Tom }> = {
  R: { rotulo: 'Rascunho', tom: 'neutro' },
  C: { rotulo: 'Solicitada', tom: 'ciano' },
  Q: { rotulo: 'Em cotação', tom: 'ciano' },
  S: { rotulo: 'Análise de propostas', tom: 'ciano' },
  E: { rotulo: 'Em aprovação', tom: 'lavanda' },
  A: { rotulo: 'Aprovada', tom: 'sucesso' },
  O: { rotulo: 'Pedido emitido', tom: 'sucesso' },
  X: { rotulo: 'Reprovada', tom: 'erro' },
  K: { rotulo: 'Cancelada', tom: 'neutro' },
};

export type IdEtapa = 'solicitada' | 'cotacao' | 'analise' | 'aprovacao' | 'aprovada' | 'pedido' | 'concluida' | 'cancelada';

export interface Etapa {
  id: IdEtapa;
  rotulo: string;
  cor: string;
  final?: 'sucesso' | 'erro';
}

export const etapasSolicitacao: Etapa[] = [
  { id: 'solicitada', rotulo: 'Solicitada', cor: '--tinta-2' },
  { id: 'cotacao', rotulo: 'Em cotação', cor: '--acao' },
  { id: 'analise', rotulo: 'Análise de propostas', cor: '--acao' },
  { id: 'aprovacao', rotulo: 'Em aprovação', cor: '--lavanda-forte' },
  { id: 'aprovada', rotulo: 'Aprovada', cor: '--sucesso' },
  { id: 'pedido', rotulo: 'Pedido emitido', cor: '--sucesso' },
  { id: 'concluida', rotulo: 'Concluídas', cor: '--sucesso', final: 'sucesso' },
  { id: 'cancelada', rotulo: 'Canceladas', cor: '--erro', final: 'erro' },
];

const ETAPA_DA_SITUACAO: Record<string, IdEtapa> = { R: 'solicitada', C: 'solicitada', Q: 'cotacao', S: 'analise', E: 'aprovacao', X: 'aprovacao', A: 'aprovada', K: 'cancelada' };

export function etapaDe(s: { situacao: string; dataConclusao?: string | null }): IdEtapa {
  return s.situacao === 'O' ? (s.dataConclusao ? 'concluida' : 'pedido') : ETAPA_DA_SITUACAO[s.situacao] ?? 'solicitada';
}

export const situacoesOrdem: Record<string, { rotulo: string; tom: Tom }> = {
  E: { rotulo: 'Emitida', tom: 'neutro' },
  A: { rotulo: 'Em aprovação', tom: 'lavanda' },
  F: { rotulo: 'Enviada ao fornecedor', tom: 'ciano' },
  C: { rotulo: 'Confirmada', tom: 'sucesso' },
  D: { rotulo: 'Com divergência', tom: 'lavanda' },
  N: { rotulo: 'Recusada', tom: 'erro' },
  R: { rotulo: 'Recebida', tom: 'sucesso' },
  X: { rotulo: 'Cancelada', tom: 'neutro' },
};

@Component({
  selector: 'of-selo-situacao',
  template: `<span class="selo" [class]="'selo selo-' + info().tom">{{ info().rotulo }}</span>`,
})
export class SeloSituacao {
  readonly situacao = input.required<string>();
  readonly tipo = input<'solicitacao' | 'ordem'>('solicitacao');
  readonly concluida = input(false);
  protected readonly info = computed(() =>
    this.concluida() && this.tipo() === 'solicitacao' && this.situacao() === 'O'
      ? { rotulo: 'Concluída', tom: 'sucesso' as Tom }
      : (this.tipo() === 'ordem' ? situacoesOrdem : situacoesSolicitacao)[this.situacao()] ?? { rotulo: this.situacao(), tom: 'neutro' as Tom }
  );
}

export function numeroSc(numero: number): string {
  return `SC-${String(numero).padStart(6, '0')}`;
}

export function numeroOc(numero: number): string {
  return `OC-${String(numero).padStart(6, '0')}`;
}
