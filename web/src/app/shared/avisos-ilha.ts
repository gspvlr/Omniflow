import { Component, DestroyRef, effect, ElementRef, inject, input, viewChild } from '@angular/core';
import { Aviso, AvisosService, ModeloAviso } from '../core/avisos';
import { Icone, NomeIcone } from './icone';

const icones: Record<Aviso['tipo'], NomeIcone> = { sucesso: 'check-cheio', erro: 'alerta-cheio', info: 'info-cheio' };

@Component({
  selector: 'of-aviso',
  imports: [Icone],
  host: {
    '[class]': "'avs avs-' + modelo() + ' avs-' + aviso().tipo",
    '[class.avs-pausado]': 'aviso().pausado',
    '[attr.role]': "aviso().tipo === 'erro' ? 'alert' : 'status'",
    '(mouseenter)': 'avisos.pausar(aviso().id)',
    '(mouseleave)': 'avisos.retomar(aviso().id)',
    '(focusin)': 'avisos.pausar(aviso().id)',
    '(focusout)': 'avisos.retomar(aviso().id)',
  },
  template: `
    <span class="avs-icone"><of-icone [nome]="icone()" /></span>
    <div class="avs-corpo">
      @if (modelo() === 'cartao') { <strong class="avs-titulo">{{ aviso().titulo }}</strong> }
      <span class="avs-texto">{{ aviso().texto }}</span>
    </div>
    @if (aviso().acao; as acao) {
      <button type="button" class="avs-acao" (click)="avisos.executar(aviso())">{{ acao.rotulo }}</button>
    }
    <button type="button" class="avs-fechar" aria-label="Fechar aviso" (click)="avisos.fechar(aviso().id)"><of-icone nome="x" /></button>
    @if (!estatico()) {
      <span class="avs-tempo" [style.animation-duration.ms]="aviso().duracao" aria-hidden="true"></span>
    }
  `,
  styles: `
    :host { --avs-cor: var(--acao); position: relative; overflow: hidden; pointer-events: auto; display: flex; align-items: center; gap: 12px; font-size: 14.5px; line-height: 1.45; }
    :host(.avs-sucesso) { --avs-cor: var(--sucesso); }
    :host(.avs-erro) { --avs-cor: var(--erro); }

    :host(.avs-cartao) { align-items: flex-start; padding: 14px 10px 16px 14px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-solida); color: var(--tinta); box-shadow: var(--sombra); }
    :host(.avs-cartao) .avs-icone { color: var(--avs-cor); font-size: 20px; }
    :host(.avs-cartao) .avs-corpo { padding-top: 1px; }

    :host(.avs-faixa) { --icone-recorte: var(--faixa-fundo); padding: 10px 8px 12px 14px; border-radius: 10px; border: 1px solid var(--faixa-borda); background: var(--faixa-fundo); color: #E9EEF2; box-shadow: 0 4px 14px rgba(0, 0, 0, .14); }
    :host(.avs-faixa) .avs-icone { color: var(--avs-cor); font-size: 18px; }
    :host(.avs-faixa.avs-sucesso) .avs-icone { color: #8FD1B4; }
    :host(.avs-faixa.avs-erro) .avs-icone { color: #EE9AA4; }
    :host(.avs-faixa.avs-info) .avs-icone { color: #9CCFDB; }
    :host(.avs-faixa) .avs-acao { color: #9CCFDB; }
    :host(.avs-faixa) .avs-fechar { color: #E9EEF2; }

    :host(.avs-ilha) { padding: 7px 8px 7px 12px; border-radius: 999px; border: 1px solid var(--borda); background: var(--superficie-solida); color: var(--tinta); box-shadow: var(--sombra); }
    :host(.avs-ilha) .avs-icone { color: var(--avs-cor); font-size: 18px; }
    :host(.avs-ilha) .avs-tempo { left: 16px; right: 16px; }

    .avs-icone { flex: none; display: grid; place-items: center; }
    .avs-corpo { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; overflow-wrap: anywhere; }
    .avs-titulo { font-weight: 600; }
    :host(.avs-cartao) .avs-texto { color: var(--tinta-2); }
    .avs-acao { flex: none; border: 0; background: transparent; padding: 6px 8px; border-radius: 6px; color: var(--acao); font: inherit; font-weight: 600; cursor: pointer; }
    .avs-acao:hover { text-decoration: underline; }
    .avs-fechar { flex: none; width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 6px; background: transparent; color: var(--tinta-2); font-size: 15px; cursor: pointer; opacity: .75; transition: opacity var(--t-3) var(--curva), background var(--t-3) var(--curva); }
    @media (max-width: 600px) { :host(.avs-ilha) { border-radius: 16px; } }
    .avs-fechar:hover { opacity: 1; background: var(--hover); }
    .avs-tempo { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: var(--avs-cor); opacity: .45; transform-origin: left; animation: avs-tempo linear forwards; }
    :host(.avs-pausado) .avs-tempo { animation-play-state: paused; }
    @keyframes avs-tempo { from { transform: scaleX(1); } to { transform: scaleX(0); } }
  `,
})
export class AvisoItem {
  protected readonly avisos = inject(AvisosService);
  readonly aviso = input.required<Aviso>();
  readonly modelo = input.required<ModeloAviso>();
  readonly estatico = input(false);
  protected icone(): NomeIcone {
    return icones[this.aviso().tipo];
  }
}

@Component({
  selector: 'of-avisos-ilha',
  imports: [AvisoItem],
  template: `
    <div #area class="avs-area" popover="manual" [class.avs-embaixo]="avisos.modelo() === 'faixa'" aria-live="polite">
      @for (aviso of avisos.lista(); track aviso.id) {
        <of-aviso class="avs-entrar" [aviso]="aviso" [modelo]="avisos.modelo()" />
      }
    </div>
  `,
  styles: `
    .avs-area { position: fixed; inset: calc(56px + env(safe-area-inset-top)) 16px auto auto; z-index: 1000; margin: 0; padding: 0; border: 0; background: transparent; color: inherit; overflow: visible; width: min(380px, calc(100vw / var(--zoom, 1) - 24px)); height: auto; pointer-events: none; }
    .avs-area:popover-open { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
    .avs-area of-aviso { width: 100%; }
    .avs-embaixo { inset: auto 16px max(16px, env(safe-area-inset-bottom)) auto; }
    .avs-embaixo:popover-open { flex-direction: column-reverse; }
    .avs-entrar { animation: avs-entrar var(--dur-painel) var(--curva) var(--atraso) backwards; }
    @keyframes avs-entrar { from { opacity: 0; transform: translateX(12px); } to { opacity: 1; transform: none; } }
    @media (max-width: 600px) { .avs-area { right: 10px; left: 10px; width: auto; } }
    @media (prefers-reduced-motion: reduce) { .avs-entrar { animation-name: avs-aparecer; } @keyframes avs-aparecer { from { opacity: 0; } to { opacity: 1; } } }
  `,
})
export class AvisosIlha {
  protected readonly avisos = inject(AvisosService);
  private readonly area = viewChild.required<ElementRef<HTMLElement>>('area');

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const mostrar = () => {
      const area = this.area().nativeElement;
      if (area.matches(':popover-open')) area.hidePopover();
      const ativo = document.activeElement?.closest<HTMLDialogElement>('dialog:modal');
      const destino = ativo ?? [...document.querySelectorAll<HTMLDialogElement>('dialog:modal')].at(-1) ?? host;
      if (area.parentElement !== destino) destino.append(area);
      area.showPopover();
    };
    let anterior = 0;
    effect(() => {
      const total = this.avisos.lista().length;
      const area = this.area().nativeElement;
      if (total === 0 && area.matches(':popover-open')) area.hidePopover();
      if (total > 0 && (total > anterior || !area.matches(':popover-open'))) mostrar();
      anterior = total;
    });
    const aoFechar = (evento: Event) => {
      const area = this.area().nativeElement;
      if (!(evento.target instanceof HTMLDialogElement) || !evento.target.contains(area)) return;
      host.append(area);
      if (this.avisos.lista().length) mostrar();
    };
    document.addEventListener('close', aoFechar, true);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('close', aoFechar, true);
      this.area().nativeElement.remove();
    });
  }
}
