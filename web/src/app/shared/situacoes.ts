import { Component, computed, input } from '@angular/core';

type Tom = 'neutro' | 'ciano' | 'lavanda' | 'sucesso' | 'erro';

export const situacoesSolicitacao: Record<string, { rotulo: string; tom: Tom }> = {
  R: { rotulo: 'Rascunho', tom: 'neutro' },
  C: { rotulo: 'Aguardando cotação', tom: 'ciano' },
  Q: { rotulo: 'Em cotação', tom: 'ciano' },
  S: { rotulo: 'Aguardando escolha', tom: 'ciano' },
  E: { rotulo: 'Em aprovação', tom: 'lavanda' },
  A: { rotulo: 'Aprovada', tom: 'sucesso' },
  O: { rotulo: 'OC emitida', tom: 'sucesso' },
  X: { rotulo: 'Reprovada', tom: 'erro' },
  K: { rotulo: 'Cancelada', tom: 'neutro' },
};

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
  protected readonly info = computed(() =>
    (this.tipo() === 'ordem' ? situacoesOrdem : situacoesSolicitacao)[this.situacao()] ?? { rotulo: this.situacao(), tom: 'neutro' as Tom }
  );
}

export function numeroSc(numero: number): string {
  return `SC-${String(numero).padStart(6, '0')}`;
}

export function numeroOc(numero: number): string {
  return `OC-${String(numero).padStart(6, '0')}`;
}
