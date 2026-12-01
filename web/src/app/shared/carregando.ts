import { Component, input } from '@angular/core';

@Component({
  selector: 'of-carregando',
  template: `
    <div class="crg" [class.crg-tela]="telaCheia()" role="status" aria-live="polite">
      <div class="crg-palco">
        <img class="crg-felino" src="simbolo.png" alt="" aria-hidden="true" />
        <svg class="crg-pulso" viewBox="0 0 240 48" aria-hidden="true">
          <defs>
            <linearGradient id="crg-gradiente" x1="0" x2="1">
              <stop offset="0" stop-color="#55D8F2" />
              <stop offset=".55" stop-color="#6FE6C1" />
              <stop offset="1" stop-color="#C3A6F7" />
            </linearGradient>
          </defs>
          <polyline class="crg-trilho" points="0,26 70,26 84,26 94,8 104,42 114,18 122,26 240,26" />
          <polyline class="crg-linha" points="0,26 70,26 84,26 94,8 104,42 114,18 122,26 240,26" />
        </svg>
      </div>
      <span class="crg-texto">{{ texto() }}</span>
    </div>
  `,
  styles: `
    .crg { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 24px; }
    .crg-tela { position: fixed; inset: 0; z-index: 900; justify-content: center; background: color-mix(in srgb, var(--fundo) 72%, transparent); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); animation: crg-aparecer var(--dur-transicao) var(--curva) var(--atraso) backwards; }
    .crg-palco { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .crg-felino { width: 84px; height: auto; animation: crg-batida 1.4s var(--curva) infinite; transform-origin: 50% 60%; }
    .crg-pulso { width: 200px; height: 40px; overflow: visible; }
    .crg-trilho, .crg-linha { fill: none; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
    .crg-trilho { stroke: var(--borda-forte); }
    .crg-linha { stroke: url(#crg-gradiente); stroke-dasharray: 90 400; animation: crg-correr 1.4s linear infinite; }
    .crg-texto { font-size: 14.5px; color: var(--tinta-2); letter-spacing: .02em; }
    @keyframes crg-correr { from { stroke-dashoffset: 90; } to { stroke-dashoffset: -310; } }
    @keyframes crg-batida { 0%, 40%, 100% { transform: none; } 50% { transform: scale(1.07); } 60% { transform: scale(.98); } 70% { transform: scale(1.04); } }
    @keyframes crg-aparecer { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) {
      .crg-felino { animation: none; }
      .crg-linha { animation: crg-respirar 1.6s ease-in-out infinite; stroke-dasharray: none; }
      @keyframes crg-respirar { 50% { opacity: .35; } }
    }
  `,
})
export class Carregando {
  readonly texto = input('Carregando…');
  readonly telaCheia = input(false);
}
