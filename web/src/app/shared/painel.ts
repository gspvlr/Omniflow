import { Component, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { AvisosService } from '../core/avisos';
import { Icone } from './icone';

@Component({
  selector: 'of-painel',
  imports: [Icone],
  template: `
    <dialog #painel class="pnl" [class.pnl-cheio]="cheio()" [class.pnl-saindo]="saindo()" [class.pnl-estreito]="estreito()" [attr.aria-label]="rotulo()"
      (cancel)="$event.preventDefault(); fechar()" (click)="cliqueFora($event)">
      <div class="pnl-borda">
        @if (voltar()) {
          <button type="button" class="pnl-acao" aria-label="Voltar" title="Voltar (Esc)" (click)="fechar()"><of-icone nome="voltar" /></button>
        } @else {
          <button type="button" class="pnl-acao" aria-label="Fechar" title="Fechar (Esc)" (click)="fechar()"><of-icone nome="x" /></button>
        }
        @if (link()) {
          <button type="button" class="pnl-acao" aria-label="Copiar link" title="Copiar link" (click)="copiar()"><of-icone nome="link" /></button>
        }
        <button type="button" class="pnl-acao" [attr.aria-label]="cheio() ? 'Voltar ao painel' : 'Abrir em tela cheia'" [title]="cheio() ? 'Voltar ao painel' : 'Abrir em tela cheia'"
          [attr.aria-pressed]="cheio()" (click)="cheio.set(!cheio())"><of-icone [nome]="cheio() ? 'recolher-tela' : 'expandir'" /></button>
      </div>
      <div class="pnl-corpo">
        @if (aberto()) { <ng-content /> }
      </div>
    </dialog>
  `,
  styles: `
    .pnl { position: fixed; inset: 0 0 0 auto; margin: 0; width: min(1240px, calc(94vw / var(--zoom, 1))); max-width: none; height: calc(100dvh / var(--zoom, 1)); max-height: none; padding: 0; border: 0; border-left: 1px solid var(--borda); background: var(--fundo); color: var(--tinta); box-shadow: -24px 0 60px -20px rgba(10, 14, 18, .35); overflow: visible; transition: width var(--dur-painel) var(--curva), transform var(--dur-painel) var(--curva); }
    .pnl[open] { display: flex; animation: pnl-entrar var(--dur-painel) var(--curva) var(--atraso) backwards; }
    .pnl-estreito { width: min(780px, 86vw); }
    :host-context(.dark) .pnl { background: #1E262D; --superficie-solida: #252E36; --superficie-elevada: #29333B; --neutro-fundo: #2D3841; --campo-fundo: #222B32; }
    .pnl:has(.pnl[open]) { transform: translateX(-36px); }
    .pnl-cheio:has(.pnl[open]) { transform: none; }
    .pnl.pnl-saindo { animation: pnl-sair var(--dur-pop) ease-in forwards; }
    .pnl::backdrop { background: rgba(10, 14, 18, .38); }
    .pnl[open]::backdrop { animation: pnl-fundo var(--dur-transicao) var(--curva) backwards; }
    .pnl.pnl-saindo::backdrop { animation: pnl-fundo-sair var(--dur-pop) ease-in forwards; }
    .pnl-cheio { width: calc(100vw / var(--zoom, 1)); }
    .pnl-corpo { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; padding: 18px 22px; }
    .pnl-borda { position: absolute; top: 18px; left: -52px; display: flex; flex-direction: column; gap: 8px; }
    .pnl-cheio .pnl-borda { left: 16px; z-index: 2; }
    .pnl-cheio .pnl-corpo { padding-left: 70px; }
    .pnl-acao { width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid var(--borda-forte); border-radius: 50%; background: var(--superficie-elevada); color: var(--tinta-2); font-size: 16px; cursor: pointer; box-shadow: 0 2px 8px rgba(10, 14, 18, .12); transition: background var(--t-3) var(--curva), color var(--t-3) var(--curva), border-color var(--t-3) var(--curva), transform var(--t-1) var(--curva); }
    .pnl-acao:hover { background: var(--ciano-fundo); border-color: var(--acao); color: var(--acao); }
    @keyframes pnl-entrar { from { transform: translateX(48px); opacity: 0; } to { transform: none; opacity: 1; } }
    @keyframes pnl-sair { to { transform: translateX(40px); opacity: 0; } }
    @keyframes pnl-fundo { from { opacity: 0; } to { opacity: 1; } }
    @keyframes pnl-fundo-sair { to { opacity: 0; } }
    @media (max-width: 700px) {
      .pnl, .pnl-cheio, .pnl-estreito { width: calc(100vw / var(--zoom, 1)); border-left: 0; }
      .pnl:has(.pnl[open]) { transform: none; }
      .pnl-corpo { padding: 14px 14px 12px; }
      .pnl-borda, .pnl-cheio .pnl-borda { left: auto; right: 14px; top: 12px; flex-direction: row; z-index: 2; }
      .pnl-cheio .pnl-corpo { padding-left: 14px; }
      .pnl-acao { width: 34px; height: 34px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .pnl[open], .pnl.pnl-saindo, .pnl[open]::backdrop, .pnl.pnl-saindo::backdrop { animation-duration: .01s; }
    }
  `,
})
export class Painel {
  private readonly avisos = inject(AvisosService);
  readonly aberto = input(false);
  readonly rotulo = input('Detalhe');
  readonly link = input<string | null>(null);
  readonly voltar = input(false);
  readonly estreito = input(false);
  readonly fechado = output<void>();
  protected readonly cheio = signal(false);
  protected readonly saindo = signal(false);
  private readonly painel = viewChild.required<ElementRef<HTMLDialogElement>>('painel');

  constructor() {
    effect(() => {
      const dialogo = this.painel().nativeElement;
      if (this.aberto() && !dialogo.open) {
        this.saindo.set(false);
        dialogo.showModal();
      } else if (!this.aberto() && dialogo.open) {
        dialogo.close();
      }
    });
  }

  protected fechar(): void {
    if (this.saindo()) return;
    this.saindo.set(true);
    const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('sem-animacao');
    setTimeout(() => {
      this.painel().nativeElement.close();
      this.saindo.set(false);
      this.cheio.set(false);
      this.fechado.emit();
    }, reduzido ? 0 : 240);
  }

  protected cliqueFora(evento: MouseEvent): void {
    if (evento.target !== this.painel().nativeElement) return;
    const caixa = this.painel().nativeElement.getBoundingClientRect();
    if (evento.clientX < caixa.left || evento.clientX > caixa.right || evento.clientY < caixa.top || evento.clientY > caixa.bottom) this.fechar();
  }

  protected async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.link()!);
      this.avisos.sucesso('Link copiado. Quem tiver acesso abre direto este card.');
    } catch {
      this.avisos.info(this.link()!);
    }
  }
}
