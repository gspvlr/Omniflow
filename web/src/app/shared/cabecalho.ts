import { Component, computed, inject, input, OnInit } from '@angular/core';
import { FavoritosService } from '../core/favoritos';
import { Icone } from './icone';

@Component({
  selector: 'of-cabecalho',
  imports: [Icone],
  template: `
    <header class="cab">
      <div class="cab-titulos">
        @if (eyebrow()) { <span class="cab-eyebrow">{{ eyebrow() }}</span> }
        <div class="cab-linha">
          <h1 class="titulo-pagina">{{ titulo() }}</h1>
          @if (modulo(); as id) {
            <button type="button" class="cab-estrela" [class.cab-fixado]="fixado()" [attr.aria-pressed]="fixado()"
              [attr.aria-label]="fixado() ? 'Tirar dos atalhos do início' : 'Fixar nos atalhos do início'"
              [title]="fixado() ? 'Tirar dos atalhos do início' : 'Fixar nos atalhos do início'" (click)="favoritos.alternar(id)">
              <of-icone [nome]="fixado() ? 'estrela-cheia' : 'estrela'" />
            </button>
          }
        </div>
      </div>
      <div class="cab-acoes"><ng-content /></div>
    </header>
  `,
  styles: `
    .cab { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; }
    .cab-titulos { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .cab-eyebrow { font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cab-linha { display: flex; align-items: center; gap: 6px; }
    .cab-estrela { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font-size: 17px; cursor: pointer; transition: background var(--t-3) var(--curva), color var(--t-3) var(--curva); }
    .cab-estrela:hover { background: var(--hover); color: var(--tinta); }
    .cab-fixado, .cab-fixado:hover { color: var(--acao); }
    .cab-acoes { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    @media (max-width: 600px) { .cab-acoes { width: 100%; } }
  `,
})
export class Cabecalho implements OnInit {
  protected readonly favoritos = inject(FavoritosService);
  readonly titulo = input.required<string>();
  readonly eyebrow = input<string | null>(null);
  readonly modulo = input<number | null>(null);
  protected readonly fixado = computed(() => this.favoritos.ids().has(this.modulo() ?? -1));

  ngOnInit(): void {
    if (this.modulo()) this.favoritos.carregar().catch(() => {});
  }
}
