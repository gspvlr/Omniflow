import { Component, computed, ElementRef, inject, input, model, signal, viewChild } from '@angular/core';
import { caixaSemZoom, telaSemZoom } from '../../core/aparencia';
import { Icone } from '../icone';
import { FiltroOpcoes, OpcaoFiltro } from './filtros';

export type Ordem = { coluna: string; direcao: 'asc' | 'desc' } | null;

@Component({
  selector: 'of-filtro-coluna',
  imports: [Icone, FiltroOpcoes],
  template: `
    <button type="button" class="fco-cab" [class.fco-ativo]="ativo()" [attr.aria-label]="'Filtrar e ordenar ' + rotulo()" aria-haspopup="dialog" (click)="abrir()">
      <span>{{ rotulo() }}</span>
      @if (direcao(); as d) { <of-icone class="fco-seta" [class.fco-desc]="d === 'desc'" nome="direita" /> }
      <of-icone class="fco-funil" nome="funil" />
    </button>
    <div #pop popover class="fco-pop" role="dialog" [attr.aria-label]="'Filtro de ' + rotulo()">
      <div class="fco-ordem">
        <button type="button" [class.fco-on]="direcao() === 'asc'" (click)="ordenar('asc')"><of-icone nome="direita" /> {{ numerico() ? 'Menor primeiro' : 'A → Z' }}</button>
        <button type="button" [class.fco-on]="direcao() === 'desc'" (click)="ordenar('desc')"><of-icone class="fco-desc" nome="direita" /> {{ numerico() ? 'Maior primeiro' : 'Z → A' }}</button>
      </div>
      @if (opcoes().length) {
        <of-filtro-opcoes [opcoes]="opcoes()" [(marcados)]="marcados" />
      }
      @if (ativo()) {
        <button type="button" class="fco-limpar" (click)="limpar()">Limpar esta coluna</button>
      }
    </div>
  `,
  styles: `
    :host { display: inline-flex; }
    .fco-cab { display: inline-flex; align-items: center; gap: 6px; margin: -4px -6px; padding: 4px 6px; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; letter-spacing: inherit; text-transform: inherit; cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .fco-cab:hover, .fco-cab:focus-visible { background: var(--hover); outline: none; }
    .fco-funil { font-size: 12px; opacity: 0; transition: opacity var(--t-2) var(--curva); }
    .fco-cab:hover .fco-funil, .fco-cab:focus-visible .fco-funil, .fco-ativo .fco-funil { opacity: 1; }
    .fco-ativo { background: var(--ciano-fundo); color: var(--acao); }
    .fco-seta { font-size: 12px; rotate: -90deg; }
    .fco-seta.fco-desc, .fco-ordem .fco-desc { rotate: 90deg; }
    .fco-pop { position: fixed; inset: auto; margin: 0; width: min(280px, calc(100vw / var(--zoom, 1) - 16px)); max-height: calc(var(--vvh, 100dvh) - 16px); overflow-y: auto; padding: 10px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); color: var(--tinta); box-shadow: var(--sombra-elevada); text-transform: none; letter-spacing: normal; font-size: 14px; font-weight: 400; }
    .fco-pop:popover-open { display: flex; flex-direction: column; gap: 8px; animation: fco-entrar var(--t-2) var(--curva); transform-origin: top left; }
    .fco-ordem { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .fco-ordem button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; border: 1px solid var(--borda-forte); border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; font-size: 13px; cursor: pointer; transition: background var(--t-2) var(--curva), border-color var(--t-2) var(--curva); }
    .fco-ordem button:hover { background: var(--hover); }
    .fco-ordem of-icone { rotate: -90deg; font-size: 12px; }
    .fco-ordem .fco-on { border-color: var(--acao); background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .fco-limpar { align-self: flex-start; padding: 2px 0; border: 0; background: transparent; color: var(--erro); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
    @keyframes fco-entrar { from { opacity: 0; transform: translateY(-4px) scale(.96); } }
    @media (hover: none), (pointer: coarse) { .fco-funil { opacity: .55; } }
    @media (prefers-reduced-motion: reduce) { .fco-pop:popover-open { animation: none; } }
  `,
})
export class FiltroColuna {
  readonly coluna = input.required<string>();
  readonly rotulo = input.required<string>();
  readonly opcoes = input<OpcaoFiltro[]>([]);
  readonly numerico = input(false);
  readonly marcados = model<string[]>([]);
  readonly ordem = model<Ordem>(null);
  protected readonly direcao = computed(() => (this.ordem()?.coluna === this.coluna() ? this.ordem()!.direcao : null));
  protected readonly ativo = computed(() => this.marcados().length > 0 || !!this.direcao());
  private readonly pop = viewChild.required<ElementRef<HTMLElement>>('pop');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected abrir(): void {
    const pop = this.pop().nativeElement;
    if (pop.matches(':popover-open')) {
      pop.hidePopover();
      return;
    }
    pop.showPopover();
    const caixa = caixaSemZoom(this.host);
    const tela = telaSemZoom();
    pop.style.top = `${Math.max(8, Math.min(caixa.bottom + 8, tela.altura - pop.offsetHeight - 8))}px`;
    pop.style.left = `${Math.max(8, Math.min(caixa.left - 6, tela.largura - pop.offsetWidth - 8))}px`;
  }

  protected ordenar(direcao: 'asc' | 'desc'): void {
    this.ordem.set(this.direcao() === direcao ? null : { coluna: this.coluna(), direcao });
  }

  protected limpar(): void {
    this.marcados.set([]);
    if (this.direcao()) this.ordem.set(null);
  }
}
