import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth';
import { Icone, iconeModulo, NomeIcone } from '../shared/icone';

export const tituloDaPagina = signal<string | null>(null);

const ICONES_GRUPO: Record<string, NomeIcone> = { Compras: 'carrinho', Cadastros: 'grade' };

@Component({
  selector: 'of-trilha-topo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, RouterLink],
  host: { '(document:keydown.escape)': 'aberto.set(false)' },
  template: `
    @if (aberto()) { <span class="trt-fundo" (click)="aberto.set(false)" aria-hidden="true"></span> }
    <nav class="trt" aria-label="Você está em">
      <a routerLink="/"><of-icone nome="casa" />Home</a>
      @if (trilha(); as t) {
        <i aria-hidden="true">›</i>
        @if (t.irmas.length > 1) {
          <div class="trt-mod" [class.trt-fixo]="aberto()" [class.trt-off]="recolhido()" (pointerleave)="recolhido.set(false)">
            <button type="button" aria-haspopup="menu" [attr.aria-expanded]="aberto()" (click)="aberto.set(!aberto())">
              <of-icone [nome]="t.icone" /><span class="trt-mod-nome">{{ t.modulo }}</span><span class="trt-mod-atual">{{ t.atual }}</span><of-icone class="trt-seta" nome="abaixo" />
            </button>
            <div class="trt-lista" role="menu">
              @for (i of t.irmas; track i.idModulo) {
                <a role="menuitem" [routerLink]="i.url" [class.trt-aqui]="i.url === t.url" [attr.aria-current]="i.url === t.url ? 'page' : null" (click)="recolher()">
                  <of-icone [nome]="icone(i.icone)" />{{ i.modulo }}
                </a>
              }
            </div>
          </div>
          <i aria-hidden="true">›</i>
          <span class="trt-atual trt-atual-par" aria-current="page">{{ t.atual }}</span>
        } @else {
          <span class="trt-grupo"><of-icone [nome]="t.icone" />{{ t.modulo }}</span>
          <i aria-hidden="true">›</i>
          <span class="trt-atual" aria-current="page">{{ t.atual }}</span>
        }
      } @else if (atualSolto(); as a) {
        <i aria-hidden="true">›</i>
        <span class="trt-atual" aria-current="page">{{ a }}</span>
      }
    </nav>
  `,
  styles: `
    :host { display: flex; flex: 0 1 auto; min-width: 0; }
    .trt { display: flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%; height: 36px; padding: 0 16px 0 14px; border: 1px solid var(--borda-forte); border-radius: 999px; background: var(--superficie-solida); box-shadow: 0 1px 2px rgba(42, 47, 51, .06); color: var(--tinta-2); font-size: 12.5px; font-weight: 500; white-space: nowrap; }
    .trt a, .trt span, .trt-mod > button { display: inline-flex; align-items: center; gap: 6px; color: inherit; text-decoration: none; }
    .trt a:hover, .trt-mod > button:hover { color: var(--acao); text-decoration: none; }
    .trt of-icone { flex: none; font-size: 15px; opacity: .85; }
    .trt i { font-style: normal; opacity: .5; }
    .trt .trt-atual { display: block; min-width: 0; overflow: hidden; color: var(--tinta); font-weight: 600; text-overflow: ellipsis; }
    .trt-mod { position: relative; display: flex; min-width: 0; }
    .trt-mod > button { min-width: 0; max-width: 100%; padding: 0; border: 0; background: none; font: inherit; cursor: pointer; }
    .trt-mod > button:focus-visible { outline: 2px solid var(--acao); outline-offset: 4px; border-radius: 6px; }
    .trt .trt-mod-atual { display: none; min-width: 0; overflow: hidden; color: var(--tinta); font-weight: 600; text-overflow: ellipsis; }
    .trt-seta { margin-left: -3px; opacity: .7; transition: rotate var(--t-3) var(--curva); }
    .trt-fundo { position: fixed; inset: 0; z-index: 1290; }
    .trt-lista { position: absolute; top: calc(100% + 14px); left: -14px; z-index: 2000; display: flex; flex-direction: column; gap: 2px; min-width: 230px; max-height: calc(60dvh / var(--zoom, 1)); padding: 6px; overflow-y: auto; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); visibility: hidden; opacity: 0; transform: translateY(-6px) scale(.98); transform-origin: top left; transition: opacity var(--t-2) ease, transform .22s var(--curva), visibility 0s linear .32s; transition-delay: .12s, .12s, .32s; }
    .trt-lista a { min-height: 36px; padding: 6px 10px; border-radius: 9px; color: var(--tinta); font-size: 13.5px; font-weight: 500; }
    .trt-lista a:hover { background: var(--hover); color: var(--tinta); }
    .trt-lista a.trt-aqui { background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .trt-fixo .trt-lista { visibility: visible; opacity: 1; transform: none; transition-delay: 0s; }
    .trt-fixo .trt-seta { rotate: 180deg; }
    @media (hover: hover) and (pointer: fine) {
      .trt-mod::after { content: ''; position: absolute; top: 100%; left: -14px; width: 240px; height: 16px; }
      .trt-mod:not(.trt-off):hover .trt-lista { visibility: visible; opacity: 1; transform: none; transition-delay: 0s; }
      .trt-mod:not(.trt-off):hover .trt-seta { rotate: 180deg; }
    }
    @media (max-width: 600px) {
      .trt { padding: 0 11px; gap: 0; }
      .trt > a, .trt > i, .trt .trt-grupo, .trt .trt-mod-nome, .trt .trt-atual-par { display: none; }
      .trt .trt-mod-atual { display: block; }
      .trt-lista { position: fixed; top: calc(54px + env(safe-area-inset-top)); left: 8px; right: 8px; min-width: 0; max-height: calc(var(--vvh, 100dvh) - 70px); }
    }
  `,
})
export class TrilhaTopo {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly icone = iconeModulo;
  protected readonly aberto = signal(false);
  protected readonly recolhido = signal(false);
  private readonly url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });

  protected readonly trilha = computed(() => {
    const atual = this.url().split(/[?#]/)[0];
    for (const g of this.auth.menu()) {
      const item = [...g.itens].sort((a, b) => b.url.length - a.url.length).find(i => atual === i.url || atual.startsWith(i.url + '/'));
      if (!item) continue;
      const pasta = item.pasta ?? null;
      return {
        modulo: pasta ?? g.grupo,
        icone: pasta ? ('pasta' as NomeIcone) : ICONES_GRUPO[g.grupo] ?? 'grade',
        url: item.url,
        atual: item.modulo,
        irmas: g.itens.filter(i => (i.pasta ?? null) === pasta),
      };
    }
    return null;
  });

  protected readonly atualSolto = computed(() => (this.url().split(/[?#]/)[0] === '/' ? 'Acompanhamento' : tituloDaPagina()));

  protected recolher(): void {
    this.aberto.set(false);
    this.recolhido.set(true);
  }
}
