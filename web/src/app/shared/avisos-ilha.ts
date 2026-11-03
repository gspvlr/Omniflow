import { Component, inject } from '@angular/core';
import { AvisosService } from '../core/avisos';

@Component({
  selector: 'of-avisos-ilha',
  template: `
    <div class="ilh-area" aria-live="polite">
      @for (aviso of avisos.lista(); track aviso.id) {
        <div class="ilh-capsula surgir" [class]="'ilh-' + aviso.tipo" role="status">
          <svg class="ilh-anel" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" class="ilh-trilho" />
            <circle cx="12" cy="12" r="9" class="ilh-tempo" [style.animation-duration.ms]="aviso.duracao" />
          </svg>
          <span>{{ aviso.texto }}</span>
          <button type="button" class="ilh-fechar" aria-label="Fechar aviso" (click)="avisos.fechar(aviso.id)">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .ilh-area { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 1000; display: flex; flex-direction: column; gap: 8px; align-items: center; width: min(560px, calc(100vw - 32px)); pointer-events: none; }
    .ilh-capsula { pointer-events: auto; display: flex; align-items: center; gap: 10px; max-width: 100%; padding: 8px 10px 8px 12px; border-radius: 999px; background: #22272B; color: #F6F9FB; box-shadow: 0 10px 30px rgba(0,0,0,.18); font-size: 13px; }
    :host-context(.dark) .ilh-capsula { background: #F6F9FB; color: #22272B; }
    .ilh-anel { width: 18px; height: 18px; flex: none; transform: rotate(-90deg); }
    .ilh-trilho { fill: none; stroke: currentColor; opacity: .2; stroke-width: 3; }
    .ilh-tempo { fill: none; stroke-width: 3; stroke-linecap: round; stroke-dasharray: 57; stroke-dashoffset: 0; animation-name: ilh-esvaziar; animation-timing-function: linear; animation-fill-mode: forwards; }
    .ilh-sucesso .ilh-tempo { stroke: var(--marca-menta); }
    .ilh-erro .ilh-tempo { stroke: #FF7A8A; }
    .ilh-info .ilh-tempo { stroke: var(--marca-ciano); }
    :host-context(.dark) .ilh-sucesso .ilh-tempo { stroke: #13805E; }
    :host-context(.dark) .ilh-erro .ilh-tempo { stroke: #C2374B; }
    :host-context(.dark) .ilh-info .ilh-tempo { stroke: #0B7A99; }
    .ilh-fechar { border: 0; background: transparent; color: inherit; opacity: .7; font-size: 18px; line-height: 1; cursor: pointer; padding: 0 4px; }
    .ilh-fechar:hover { opacity: 1; }
    @keyframes ilh-esvaziar { to { stroke-dashoffset: 57; } }
  `,
})
export class AvisosIlha {
  protected readonly avisos = inject(AvisosService);
}
