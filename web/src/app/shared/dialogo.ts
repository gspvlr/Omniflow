import { Component, effect, ElementRef, input, output, viewChild } from '@angular/core';
import { Icone } from './icone';

@Component({
  selector: 'of-dialogo',
  imports: [Icone],
  template: `
    <dialog #dialogo class="dlg" [class.dlg-largo]="largo()" [class.dlg-amplo]="amplo()" [class.dlg-medio]="medio()" (close)="fechado.emit()" (click)="cliqueFora($event)">
      <div class="dlg-corpo">
        <header class="dlg-topo">
          <div class="dlg-titulos">
            <div class="dlg-linha">
              <h2>{{ titulo() }}</h2>
              @if (selo()) { <span class="dlg-selo">{{ selo() }}</span> }
            </div>
            @if (subtitulo()) { <p class="dlg-sub">{{ subtitulo() }}</p> }
          </div>
          <div class="dlg-acoes"><ng-content select="[acoes]" /></div>
          <button type="button" class="dlg-fechar" aria-label="Fechar" title="Fechar (Esc)" (click)="dialogo.close()"><of-icone nome="x" /></button>
        </header>
        <div class="dlg-conteudo"><ng-content /></div>
        <footer class="dlg-rodape">
          @if (modo() || obrigatorios()) {
            <span class="dlg-meta">
              @if (modo()) { <span class="dlg-modo codigo">{{ modo() }}</span> }
              @if (obrigatorios()) { <span class="dlg-nota">Campos com <b>*</b> são obrigatórios</span> }
            </span>
          }
          <ng-content select="[rodape]" />
        </footer>
      </div>
    </dialog>
  `,
  styles: `
    .dlg { width: min(600px, calc(calc(100vw / var(--zoom, 1)) - 32px)); max-width: none; max-height: min(calc(88dvh / var(--zoom, 1)), calc(var(--vvh, 100dvh) - 24px), 900px); padding: 0; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); color: var(--tinta); box-shadow: 0 24px 60px rgba(14, 20, 24, .22); overflow: hidden; }
    .dlg-medio { width: min(820px, calc(calc(100vw / var(--zoom, 1)) - 32px)); }
    .dlg-largo { width: min(1100px, calc(calc(100vw / var(--zoom, 1)) - 32px)); }
    .dlg-amplo { width: min(1240px, calc(calc(100vw / var(--zoom, 1)) - 32px)); height: min(calc(88dvh / var(--zoom, 1)), calc(var(--vvh, 100dvh) - 24px), 860px); }
    .dlg[open] { display: flex; animation: dlg-entrar var(--dur-transicao) var(--curva) var(--atraso) backwards; }
    .dlg::backdrop { background: rgba(14, 20, 24, .38); }
    .dlg[open]::backdrop { animation: dlg-fundo var(--dur-transicao) var(--curva) backwards; }
    .dlg-corpo { display: flex; flex-direction: column; flex: 1; min-height: 0; width: 100%; }
    .dlg-topo { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 20px 14px; border-bottom: 1px solid var(--borda); }
    .dlg-titulos { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .dlg-linha { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
    .dlg-topo h2 { font-size: 17px; font-weight: 650; overflow-wrap: anywhere; }
    .dlg-selo { max-width: 100%; overflow: hidden; text-overflow: ellipsis; padding: 2px 9px; border-radius: 999px; background: var(--ciano-fundo); color: var(--acao); font-size: 13px; font-weight: 600; white-space: nowrap; }
    .dlg-sub { font-size: 14px; color: var(--tinta-2); }
    .dlg-acoes { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-left: auto; }
    .dlg-acoes:empty { display: none; }
    .dlg-fechar { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border: 1px solid var(--borda-forte); border-radius: 9px; background: transparent; color: var(--tinta-2); font-size: 15px; cursor: pointer; transition: background var(--dur-micro) var(--curva), color var(--dur-micro) var(--curva), border-color var(--dur-micro) var(--curva); }
    .dlg-fechar:hover { background: var(--hover); color: var(--tinta); border-color: var(--tinta-2); }
    .dlg-conteudo { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 20px; scrollbar-width: thin; }
    .dlg-rodape { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 12px 20px; border-top: 1px solid var(--borda); background: color-mix(in srgb, var(--neutro-fundo) 45%, var(--superficie-solida)); }
    .dlg-rodape:empty { display: none; }
    .dlg-meta { display: inline-flex; align-items: center; gap: 10px; margin-right: auto; font-size: 13.5px; color: var(--tinta-2); }
    .dlg-modo { padding: 2px 8px; border: 1px solid var(--borda-forte); border-radius: 6px; font-size: 12.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; }
    .dlg-nota b { color: var(--erro); }
    @keyframes dlg-entrar { from { opacity: 0; transform: translateY(8px) scale(.985); } to { opacity: 1; transform: none; } }
    @keyframes dlg-fundo { from { opacity: 0; } to { opacity: 1; } }
    @media (max-width: 600px), (max-height: 500px) {
      .dlg, .dlg-medio, .dlg-largo, .dlg-amplo { width: calc(100vw / var(--zoom, 1)); max-height: var(--vvh, calc(100dvh / var(--zoom, 1))); height: var(--vvh, calc(100dvh / var(--zoom, 1))); border-radius: 0; border: 0; }
      .dlg-nota { display: none; }
      .dlg-topo { flex-wrap: wrap; padding: max(12px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) 10px max(14px, env(safe-area-inset-left)); gap: 8px; }
      .dlg-conteudo { padding: 12px max(14px, env(safe-area-inset-right)) 14px max(14px, env(safe-area-inset-left)); }
      .dlg-rodape { padding: 10px max(14px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left)); }
      .dlg-titulos { flex: 1; }
      .dlg-acoes { order: 3; flex: 1 1 100%; justify-content: flex-start; margin-left: 0; }
    }
    @media (prefers-reduced-motion: reduce) { .dlg[open], .dlg[open]::backdrop { animation: none; } }
  `,
})
export class Dialogo {
  readonly titulo = input.required<string>();
  readonly subtitulo = input<string | null>(null);
  readonly selo = input<string | null>(null);
  readonly modo = input<string | null>(null);
  readonly obrigatorios = input(false);
  readonly aberto = input(false);
  readonly medio = input(false);
  readonly largo = input(false);
  readonly amplo = input(false);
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
