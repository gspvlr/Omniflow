import { Component, effect, ElementRef, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'of-dialogo',
  template: `
    <dialog #dialogo class="dlg" [class.dlg-largo]="largo()" (close)="fechado.emit()" (click)="cliqueFora($event)">
      <div class="dlg-corpo">
        <header class="dlg-topo">
          <h2>{{ titulo() }}</h2>
          <button type="button" class="btn btn-icone" aria-label="Fechar" (click)="dialogo.close()">×</button>
        </header>
        <div class="dlg-conteudo"><ng-content /></div>
        <footer class="dlg-rodape"><ng-content select="[rodape]" /></footer>
      </div>
    </dialog>
  `,
  styles: `
    .dlg { width: min(600px, calc(100vw - 32px)); max-width: none; max-height: min(88dvh, 900px); padding: 0; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); color: var(--tinta); box-shadow: 0 24px 60px rgba(14, 20, 24, .22); overflow: hidden; }
    .dlg-largo { width: min(1100px, calc(100vw - 32px)); }
    .dlg[open] { display: flex; animation: dlg-entrar .2s var(--curva); }
    .dlg::backdrop { background: rgba(14, 20, 24, .32); backdrop-filter: blur(3px); }
    .dlg-corpo { display: flex; flex-direction: column; flex: 1; min-height: 0; width: 100%; }
    .dlg-topo { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border-bottom: 1px solid var(--borda); }
    .dlg-topo h2 { font-size: 16px; font-weight: 600; }
    .dlg-conteudo { flex: 1; min-height: 0; overflow-y: auto; padding: 20px; }
    .dlg-rodape { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 14px 20px; border-top: 1px solid var(--borda); }
    .dlg-rodape:empty { display: none; }
    @keyframes dlg-entrar { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
    @media (max-width: 600px) {
      .dlg, .dlg-largo { width: 100vw; max-height: 100dvh; height: 100dvh; border-radius: 0; border: 0; }
    }
    @media (prefers-reduced-motion: reduce) { .dlg[open] { animation: none; } }
  `,
})
export class Dialogo {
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
