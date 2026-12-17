import { Component, computed, input, signal } from '@angular/core';

export type ModeloCarregamento = 'traco' | 'esqueleto' | 'barra';
const CHAVE = 'omniflow.carregamento';
let proximoGradiente = 0;

function lerModelo(): ModeloCarregamento {
  try {
    const salvo = localStorage.getItem(CHAVE);
    return salvo === 'traco' || salvo === 'barra' ? salvo : 'esqueleto';
  } catch {
    return 'esqueleto';
  }
}

export const modeloCarregamento = signal<ModeloCarregamento>(lerModelo());

export function definirModeloCarregamento(modelo: ModeloCarregamento): void {
  modeloCarregamento.set(modelo);
  try {
    localStorage.setItem(CHAVE, modelo);
  } catch {}
}

@Component({
  selector: 'of-carregando',
  template: `
    @switch (modo()) {
      @case ('esqueleto') {
        <div class="crg-esq" role="status" aria-label="Carregando">
          @for (l of linhas; track l) {
            <div class="crg-esq-linha" [style.--i]="l">
              <span class="crg-osso crg-osso-bola"></span>
              <span class="crg-esq-txt"><span class="crg-osso" [style.width.%]="62 - (l % 3) * 12"></span><span class="crg-osso crg-osso-fino" [style.width.%]="40 - (l % 2) * 10"></span></span>
              <span class="crg-osso crg-osso-fim"></span>
            </div>
          }
        </div>
      }
      @case ('barra') {
        <div class="crg-barra" role="status"><span class="crg-oculto">{{ texto() }}</span></div>
      }
      @default {
        <div class="crg" [class.crg-tela]="telaCheia()" role="status" aria-live="polite">
          @if (telaCheia()) { <img class="crg-felino" src="simbolo.png" alt="" aria-hidden="true" /> }
          <svg class="crg-traco" viewBox="0 0 212 40" aria-hidden="true">
            <defs>
              <linearGradient [attr.id]="gradId" x1="0" x2="1">
                <stop offset="0" stop-color="#55D8F2" />
                <stop offset=".55" stop-color="#6FE6C1" />
                <stop offset="1" stop-color="#C3A6F7" />
              </linearGradient>
            </defs>
            <path class="crg-trilho" d="M6 26 C 38 4, 66 40, 104 20 S 170 2, 206 18" pathLength="100" />
            <path class="crg-linha" [attr.stroke]="'url(#' + gradId + ')'" d="M6 26 C 38 4, 66 40, 104 20 S 170 2, 206 18" pathLength="100" />
          </svg>
          <span class="crg-texto">{{ texto() }}</span>
        </div>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .crg { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 40px 24px; }
    .crg-tela { position: fixed; inset: 0; z-index: 900; justify-content: center; background: color-mix(in srgb, var(--fundo) 92%, transparent); animation: crg-aparecer var(--dur-transicao) var(--curva) var(--atraso) backwards; }
    .crg-felino { width: 84px; height: auto; animation: crg-aparecer .6s var(--curva) backwards; }
    .crg-traco { width: 160px; height: 32px; overflow: visible; }
    .crg-trilho, .crg-linha { fill: none; stroke-width: 3; stroke-linecap: round; }
    .crg-trilho { stroke: var(--borda); }
    .crg-linha { stroke-dasharray: 100; animation: crg-desenhar 1.8s cubic-bezier(.65, 0, .35, 1) infinite; }
    .crg-texto { font-size: 14px; color: var(--tinta-2); letter-spacing: .02em; }
    @keyframes crg-desenhar { 0% { stroke-dashoffset: 100; opacity: 1; } 55% { stroke-dashoffset: 0; opacity: 1; } 80%, 100% { stroke-dashoffset: 0; opacity: 0; } }
    @keyframes crg-aparecer { from { opacity: 0; } }

    .crg-esq { display: flex; flex-direction: column; padding: 6px 16px; }
    .crg-esq-linha { display: flex; align-items: center; gap: 12px; height: 56px; border-bottom: 1px solid var(--borda); animation: crg-aparecer .3s var(--curva) backwards; animation-delay: calc(var(--i) * 40ms); }
    .crg-esq-txt { flex: 1; display: flex; flex-direction: column; gap: 7px; }
    .crg-osso { display: block; height: 11px; border-radius: 6px; background: linear-gradient(90deg, var(--neutro-fundo) 30%, color-mix(in srgb, var(--neutro-fundo) 40%, var(--superficie-solida)) 50%, var(--neutro-fundo) 70%) 0 0 / 300% 100%; animation: crg-brilho 1.4s ease-in-out infinite; }
    .crg-osso-bola { width: 32px; height: 32px; flex: none; border-radius: 50%; }
    .crg-osso-fino { height: 9px; }
    .crg-osso-fim { width: 90px; flex: none; }
    @keyframes crg-brilho { from { background-position: 100% 0; } to { background-position: 0 0; } }

    .crg-barra { min-height: 120px; }
    .crg-oculto { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    @media (prefers-reduced-motion: reduce) {
      .crg-linha { animation: crg-respirar 1.6s ease-in-out infinite; stroke-dasharray: none; }
      .crg-osso { animation: crg-respirar 1.6s ease-in-out infinite; }
      @keyframes crg-respirar { 50% { opacity: .45; } }
    }
  `,
})
export class Carregando {
  readonly texto = input('Carregando…');
  readonly telaCheia = input(false);
  readonly lista = input(false);
  readonly modelo = input<ModeloCarregamento | null>(null);
  protected readonly gradId = `crg-grad-${++proximoGradiente}`;
  protected readonly linhas = [0, 1, 2, 3, 4, 5, 6];
  protected readonly modo = computed(() => (this.telaCheia() ? 'traco' : this.modelo() ?? (this.lista() ? modeloCarregamento() : 'traco')));
}
