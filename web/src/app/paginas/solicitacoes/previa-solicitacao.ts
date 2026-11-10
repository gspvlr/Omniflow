import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { SolicitacaoResumo } from '../../core/modelos';
import { Icone } from '../../shared/icone';
import { numeroSc, SeloSituacao } from '../../shared/situacoes';
import { prazoDe, valorTexto } from './apresentacao';
import { progressoEtapas } from './detalhe-solicitacao';

export interface Previa {
  s: SolicitacaoResumo;
  x: number;
  y: number;
  acima: boolean;
}

@Component({
  selector: 'of-previa-solicitacao',
  imports: [DatePipe, Icone, SeloSituacao],
  host: {
    role: 'tooltip',
    '[class.prv-acima]': 'previa().acima',
    '[style.left.px]': 'previa().x',
    '[style.top.px]': 'previa().acima ? null : previa().y',
    '[style.bottom.px]': 'previa().acima ? previa().y : null',
  },
  template: `
    @let s = previa().s;
    <div class="prv-topo">
      <span class="prv-codigo mono">{{ numeroSc(s.numero) }}</span>
      <of-selo-situacao [situacao]="s.situacao" />
    </div>
    <strong class="prv-titulo">{{ s.titulo }}</strong>
    <div class="prv-etapas" aria-hidden="true">
      @for (e of etapas(); track e.rotulo) { <span [class]="'prv-etapa prv-' + e.estado" [title]="e.rotulo"></span> }
    </div>
    <span class="prv-etapa-atual">{{ etapaAtual() }}</span>
    <dl class="prv-dados">
      <div><dt>Valor</dt><dd class="num">{{ valorTexto(s) }}</dd></div>
      <div><dt>Itens</dt><dd class="num">{{ s.quantidadeItens }}</dd></div>
      <div><dt>Comprador</dt><dd>{{ s.comprador || 'Na fila de compras' }}</dd></div>
      <div><dt>Necessário até</dt><dd class="num">{{ s.dataNecessidade | date: 'dd/MM/yyyy' }}
        @if (prazo(); as p) { <small [class.prv-atrasada]="p.atrasada" [class.prv-vence]="!p.atrasada">{{ p.texto }}</small> }</dd></div>
    </dl>
    @if (naoLidas() > 0) {
      <span class="prv-conversa"><of-icone nome="conversa" /> {{ naoLidas() }} {{ naoLidas() === 1 ? 'mensagem nova' : 'mensagens novas' }}</span>
    }
    <span class="prv-dica">Clique para abrir o card</span>
  `,
  styles: `
    :host { position: fixed; z-index: 60; width: 320px; display: flex; flex-direction: column; gap: 8px; padding: 14px 16px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); color: var(--tinta); box-shadow: var(--sombra-elevada); pointer-events: none; animation: prv-entrar .16s cubic-bezier(.2, .9, .3, 1.2) both; transform-origin: 24px 0; }
    :host(.prv-acima) { transform-origin: 24px 100%; animation-name: prv-entrar-acima; }
    .prv-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .prv-codigo { padding: 2px 7px; border-radius: 5px; background: var(--ciano-fundo); color: var(--acao); font-size: 12.5px; font-weight: 700; }
    .prv-titulo { font-size: 15px; font-weight: 650; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .prv-etapas { display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px; margin-top: 2px; }
    .prv-etapa { height: 5px; border-radius: 999px; background: var(--neutro-fundo); }
    .prv-feita { background: color-mix(in srgb, var(--acao) 45%, var(--neutro-fundo)); }
    .prv-atual { background: var(--acao); }
    .prv-erro { background: var(--erro); }
    .prv-parada { background: var(--borda-forte); }
    .prv-etapa-atual { margin-top: -4px; font-size: 13px; color: var(--tinta-2); }
    .prv-dados { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; margin: 2px 0 0; padding-top: 10px; border-top: 1px solid var(--borda); }
    .prv-dados dt { font-size: 12.5px; color: var(--tinta-2); }
    .prv-dados dd { margin: 1px 0 0; font-size: 14.5px; font-weight: 600; overflow-wrap: anywhere; }
    .prv-dados small { display: block; font-size: 12.5px; font-weight: 600; }
    .prv-atrasada { color: var(--erro); }
    .prv-vence { color: var(--atencao); }
    .prv-conversa { display: inline-flex; align-items: center; gap: 6px; padding: 6px 9px; border-radius: 8px; background: var(--ciano-fundo); color: var(--acao); font-size: 13.5px; font-weight: 600; }
    .prv-dica { font-size: 12.5px; color: var(--tinta-2); }
    @keyframes prv-entrar { from { opacity: 0; transform: translateY(6px) scale(.97); } }
    @keyframes prv-entrar-acima { from { opacity: 0; transform: translateY(-6px) scale(.97); } }
    @media (prefers-reduced-motion: reduce) { :host, :host(.prv-acima) { animation: none; } }
  `,
})
export class PreviaSolicitacao {
  readonly previa = input.required<Previa>();
  readonly naoLidas = input(0);
  protected readonly numeroSc = numeroSc;
  protected readonly valorTexto = valorTexto;
  protected readonly etapas = computed(() => progressoEtapas(this.previa().s.situacao));
  protected readonly etapaAtual = computed(() => {
    const atual = this.etapas().find(e => e.estado === 'atual' || e.estado === 'erro');
    if (this.previa().s.situacao === 'K') return 'Solicitação cancelada';
    if (this.previa().s.situacao === 'O') return 'Concluída: ordem de compra emitida';
    return atual ? `Etapa atual: ${atual.rotulo}` : '';
  });
  protected readonly prazo = computed(() => prazoDe(this.previa().s));
}
