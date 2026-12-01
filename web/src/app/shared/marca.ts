import { Component, input } from '@angular/core';

@Component({
  selector: 'of-marca',
  template: `
    <span class="mrc" [style.--mrc-altura.px]="altura()">
      <img src="simbolo.png" width="256" height="168" alt="" aria-hidden="true" />
      @if (!soSimbolo()) { <span class="mrc-nome"><span class="mrc-omni">Omni</span><span class="mrc-flow">Flow</span></span> }
    </span>
  `,
  styles: `
    .mrc { display: inline-flex; align-items: center; gap: calc(var(--mrc-altura) * .28); }
    .mrc img { height: var(--mrc-altura); width: auto; aspect-ratio: 256 / 168; }
    .mrc-nome { font-weight: 600; font-size: calc(var(--mrc-altura) * .62); letter-spacing: -.01em; line-height: 1; }
    .mrc-omni { color: var(--tinta); }
    .mrc-flow { color: var(--marca-ciano); }
    :host-context(:root:not(.dark)) .mrc-flow { color: #2CC3E6; }
  `,
})
export class Marca {
  readonly altura = input(28);
  readonly soSimbolo = input(false);
}
