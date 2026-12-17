import { Component, computed, effect, inject, input, OnDestroy, OnInit } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth';
import { FavoritosService } from '../core/favoritos';
import { tituloDaPagina } from '../layout/trilha-topo';
import { Icone, NomeIcone } from './icone';

const ICONES_GRUPO: Record<string, NomeIcone> = { Compras: 'carrinho', Cadastros: 'grade' };

@Component({
  selector: 'of-cabecalho',
  imports: [Icone],
  template: `
    <header class="cab">
      <span class="cab-anel" aria-hidden="true"></span>
      <div class="cab-titulos">
        @if (origem(); as o) {
          <span class="cab-eyebrow"><of-icone [nome]="o.icone" /><b>{{ o.grupo }}</b>@if (o.detalhe) { <span>{{ o.detalhe }}</span> }@if (selo()) { <span class="cab-selo">{{ selo() }}</span> }</span>
        }
        <div class="cab-linha">
          <h1 class="titulo-pagina">{{ titulo() }}</h1>
          @if (modulo(); as id) {
            <button type="button" class="cab-estrela" [class.cab-fixado]="fixado()" [attr.aria-pressed]="fixado()"
              [attr.aria-label]="fixado() ? 'Tirar dos atalhos do início' : 'Fixar nos atalhos do início'"
              [attr.data-dica]="fixado() ? 'Tirar dos atalhos do início' : 'Fixar nos atalhos do início'" (click)="favoritos.alternar(id)">
              <of-icone [nome]="fixado() ? 'estrela-cheia' : 'estrela'" />
            </button>
          }
          <ng-content select="[linha]" />
        </div>
      </div>
      <div class="cab-acoes"><ng-content /></div>
    </header>
  `,
  styles: `
    :host { display: block; flex: none; }
    .cab { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 12px 24px; flex-wrap: wrap; min-height: 76px; padding: 14px 20px; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); box-shadow: var(--sombra); }
    .cab-anel { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }
    .cab-anel::after { content: ''; position: absolute; right: -62px; top: -86px; width: 210px; height: 210px; border: 38px solid var(--ciano-fundo); border-radius: 50%; pointer-events: none; }
    .cab-titulos, .cab-acoes { position: relative; z-index: 1; }
    .cab-titulos { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0; }
    .cab-eyebrow { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 7px; font-size: 12px; font-weight: 500; color: var(--tinta-2); }
    .cab-eyebrow of-icone { font-size: 15px; color: var(--acao); }
    .cab-eyebrow b { font-weight: 600; color: var(--acao); }
    .cab-linha { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
    .cab-selo { margin-left: 4px; padding: 2px 9px; border-radius: 99px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 12px; font-weight: 500; }
    .cab-estrela { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font-size: 17px; cursor: pointer; transition: background var(--t-3) var(--curva), color var(--t-3) var(--curva); }
    .cab-estrela:hover { background: var(--hover); color: var(--tinta); }
    .cab-fixado, .cab-fixado:hover { color: var(--atencao); }
    .cab-acoes { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
    @media (max-width: 600px), (max-height: 500px) {
      .cab { min-height: 0; padding: 10px 12px; gap: 8px 12px; border-radius: 12px; }
      .cab-titulos { gap: 2px; }
      .cab-linha .titulo-pagina { font-size: 18px; }
      .cab-acoes { width: 100%; justify-content: flex-start; gap: 6px; }
    }
  `,
})
export class Cabecalho implements OnInit, OnDestroy {
  protected readonly favoritos = inject(FavoritosService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly titulo = input.required<string>();
  readonly eyebrow = input<string | null>(null);
  readonly modulo = input<number | null>(null);
  readonly selo = input<string | null>(null);
  protected readonly fixado = computed(() => this.favoritos.ids().has(this.modulo() ?? -1));
  private readonly url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });

  protected readonly origem = computed(() => {
    const atual = this.url().split(/[?#]/)[0];
    for (const g of this.auth.menu()) {
      const item = [...g.itens].sort((a, b) => b.url.length - a.url.length).find(i => atual === i.url || atual.startsWith(i.url + '/'));
      if (item) return { icone: ICONES_GRUPO[g.grupo] ?? ('grade' as NomeIcone), grupo: g.grupo, detalhe: item.pasta ?? null };
    }
    const e = this.eyebrow();
    if (!e) return null;
    const [grupo, ...resto] = e.split('·').map(x => x.trim());
    return { icone: ICONES_GRUPO[grupo] ?? ('grade' as NomeIcone), grupo, detalhe: resto.join(' · ') || null };
  });

  constructor() {
    effect(() => tituloDaPagina.set(this.titulo()));
  }

  ngOnInit(): void {
    if (this.modulo()) this.favoritos.carregar().catch(() => {});
  }

  ngOnDestroy(): void {
    tituloDaPagina.set(null);
  }
}
