import { Component, effect, ElementRef, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'of-painel',
  template: `
    <dialog #dialogo class="pnl" [class.pnl-largo]="largo()" (close)="fechado.emit()" (click)="cliqueFora($event)">
      <div class="pnl-corpo">
        <header class="pnl-topo">
          <h2>{{ titulo() }}</h2>
          <button type="button" class="btn btn-icone" aria-label="Fechar painel" (click)="dialogo.close()">×</button>
        </header>
        <div class="pnl-conteudo"><ng-content /></div>
        <footer class="pnl-rodape"><ng-content select="[rodape]" /></footer>
      </div>
    </dialog>
  `,
  styles: `
    .pnl { margin: 0 0 0 auto; height: 100dvh; max-height: 100dvh; width: min(560px, 100vw); max-width: 100vw; padding: 0; border: 0; border-left: 1px solid var(--borda); background: var(--superficie-solida); color: var(--tinta); box-shadow: var(--sombra); }
    .pnl-largo { width: min(1080px, 100vw); }
    .pnl[open] { animation: pnl-entrar .22s var(--curva); }
    .pnl::backdrop { background: rgba(14, 20, 24, .28); backdrop-filter: blur(2px); }
    .pnl-corpo { display: flex; flex-direction: column; height: 100%; }
    .pnl-topo { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border-bottom: 1px solid var(--borda); }
    .pnl-topo h2 { font-size: 16px; font-weight: 600; }
    .pnl-conteudo { flex: 1; min-height: 0; overflow-y: auto; padding: 20px; }
    .pnl-rodape { display: flex; justify-content: flex-end; gap: 8px; padding: 14px 20px; border-top: 1px solid var(--borda); }
    .pnl-rodape:empty { display: none; }
    @keyframes pnl-entrar { from { opacity: 0; transform: translateX(4px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .pnl[open] { animation: none; } }
  `,
})
export class Painel {
  readonly titulo = input.required<string>();
  readonly aberto = input(false);
  readonly largo = input(false);
  readonly fechado = output<void>();
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    effect(() => {
      const dialogo = this.dialogo().nativeElement;
      if (this.aberto() && !dialogo.open) dialogo.showModal();
      if (!this.aberto() && dialogo.open) dialogo.close();
    });
  }

  protected cliqueFora(evento: MouseEvent): void {
    if (evento.target === this.dialogo().nativeElement) this.dialogo().nativeElement.close();
  }
}
