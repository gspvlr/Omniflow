import { Location } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth';
import { FavoritosService } from '../core/favoritos';
import { Icone, iconeModulo } from './icone';

@Component({
  selector: 'of-cabecalho',
  imports: [Icone, RouterLink],
  host: { '(document:pointerdown)': 'foraDoMenu($event)', '(document:keydown.escape)': 'irmasAbertas.set(false)' },
  template: `
    <header class="cab">
      <div class="cab-titulos">
        @if (trilha(); as t) {
          <nav class="cab-trilha" aria-label="Você está em">
            <button type="button" class="cab-voltar" aria-label="Voltar" data-dica="Voltar" (click)="voltar()"><of-icone nome="esquerda" /></button>
            <span class="cab-elo">{{ t.grupo }}</span>
            @if (t.pasta) { <of-icone class="cab-sep" nome="direita" /><span class="cab-elo">{{ t.pasta }}</span> }
            @if (t.irmas.length > 1) {
              <span class="cab-irmas-ancora">
                <button type="button" class="cab-irmas-bt" aria-haspopup="menu" [attr.aria-expanded]="irmasAbertas()" aria-label="Outras telas deste grupo"
                  data-dica="Outras telas deste grupo" (click)="irmasAbertas.set(!irmasAbertas())"><of-icone nome="direita" /></button>
                @if (irmasAbertas()) {
                  <div class="cab-irmas pop-entrar" role="menu">
                    @for (i of t.irmas; track i.idModulo) {
                      <a role="menuitem" class="cab-irma" [class.cab-irma-atual]="i.url === t.url" [routerLink]="i.url" (click)="irmasAbertas.set(false)">
                        <span class="cab-irma-icone"><of-icone [nome]="icone(i.icone)" /></span>{{ i.modulo }}
                        @if (i.url === t.url) { <of-icone class="cab-irma-check" nome="check" /> }
                      </a>
                    }
                  </div>
                }
              </span>
            }
          </nav>
        } @else if (eyebrow()) {
          <span class="cab-eyebrow">{{ eyebrow() }}</span>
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
        </div>
      </div>
      <div class="cab-acoes"><ng-content /></div>
    </header>
  `,
  styles: `
    .cab { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; }
    .cab-titulos { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .cab-eyebrow, .cab-trilha { font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cab-trilha { display: flex; align-items: center; gap: 4px; min-height: 22px; margin-left: -4px; }
    .cab-sep { font-size: 11px; opacity: .6; }
    .cab-voltar, .cab-irmas-bt { width: 22px; height: 22px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--tinta-2); font-size: 13px; cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .cab-voltar:hover, .cab-irmas-bt:hover, .cab-irmas-bt[aria-expanded="true"] { background: var(--hover); color: var(--acao); }
    .cab-voltar { margin-right: 2px; }
    .cab-irmas-bt of-icone { transition: rotate var(--t-3) var(--curva); }
    .cab-irmas-bt[aria-expanded="true"] of-icone { rotate: 90deg; }
    .cab-irmas-ancora { position: relative; }
    .cab-irmas { position: absolute; z-index: 60; top: calc(100% + 6px); left: 0; min-width: 230px; display: flex; flex-direction: column; gap: 2px; padding: 5px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); transform-origin: top left; text-transform: none; letter-spacing: 0; }
    .cab-irma { display: flex; align-items: center; gap: 9px; min-height: 36px; padding: 4px 8px; border-radius: 8px; color: var(--tinta); font-size: 14px; font-weight: 500; white-space: nowrap; text-decoration: none; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .cab-irma:hover { background: var(--hover); text-decoration: none; }
    .cab-irma-icone { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border-radius: 7px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 14px; }
    .cab-irma-atual { color: var(--acao); font-weight: 600; }
    .cab-irma-atual .cab-irma-icone { background: var(--primario); color: var(--primario-texto); }
    .cab-irma-check { margin-left: auto; font-size: 14px; }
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
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  readonly titulo = input.required<string>();
  readonly eyebrow = input<string | null>(null);
  readonly modulo = input<number | null>(null);
  protected readonly icone = iconeModulo;
  protected readonly irmasAbertas = signal(false);
  protected readonly fixado = computed(() => this.favoritos.ids().has(this.modulo() ?? -1));
  private readonly url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });

  protected readonly trilha = computed(() => {
    const atual = this.url().split(/[?#]/)[0];
    for (const g of this.auth.menu()) {
      const item = [...g.itens].sort((a, b) => b.url.length - a.url.length).find(i => atual === i.url || atual.startsWith(i.url + '/'));
      if (item) return { grupo: g.grupo, pasta: item.pasta ?? null, url: item.url, irmas: g.itens.filter(i => (i.pasta ?? null) === (item.pasta ?? null)) };
    }
    return null;
  });

  ngOnInit(): void {
    if (this.modulo()) this.favoritos.carregar().catch(() => {});
  }

  protected voltar(): void {
    if ((history.state?.navigationId ?? 1) > 1) this.location.back();
    else this.router.navigateByUrl('/');
  }

  protected foraDoMenu(evento: PointerEvent): void {
    if (this.irmasAbertas() && !(evento.target as Element).closest('.cab-irmas-ancora')) this.irmasAbertas.set(false);
  }
}
