import { Component, input } from '@angular/core';

export type NomeIcone = 'usuario' | 'cadeado' | 'olho' | 'olho-fechado' | 'entrar' | 'email' | 'lua' | 'sol' | 'voltar' | 'check' | 'chave' | 'alerta' | 'info' | 'x';

@Component({
  selector: 'of-icone',
  template: `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      @switch (nome()) {
        @case ('usuario') { <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /> }
        @case ('cadeado') { <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /> }
        @case ('olho') { <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /> }
        @case ('olho-fechado') { <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><path d="M1 1l22 22" /> }
        @case ('entrar') { <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /> }
        @case ('email') { <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 6-10 7L2 6" /> }
        @case ('lua') { <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /> }
        @case ('sol') { <circle cx="12" cy="12" r="5" /><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" /> }
        @case ('voltar') { <path d="M19 12H5" /><path d="m12 19-7-7 7-7" /> }
        @case ('check') { <path d="M20 6 9 17l-5-5" /> }
        @case ('alerta') { <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /> }
        @case ('info') { <circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /> }
        @case ('x') { <path d="M18 6 6 18M6 6l12 12" /> }
        @case ('chave') { <circle cx="7.5" cy="15.5" r="5.5" /><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3" /> }
      }
    </svg>
  `,
  styles: `
    :host { display: inline-flex; width: 1em; height: 1em; }
    svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  `,
})
export class Icone {
  readonly nome = input.required<NomeIcone>();
}
