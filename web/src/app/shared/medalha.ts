import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { MedalhaPerfil, medalhas } from '../core/insignias';

@Component({
  selector: 'of-medalha-plana',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <span class="mdp mdp-{{ raridade() }}" [class.mdp-off]="apagada()" [style.--s.px]="tamanho()">
      @if (!icone().length) {
        <span class="mdp-txt" [class.mdp-txt-n]="texto() !== null">{{ rotulo() }}</span>
      } @else {
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          @for (d of icone(); track $index) { <path [attr.d]="d" /> }
        </svg>
      }
      @if (nivel()) { <span class="mdp-nv">{{ nivel() }}</span> }
    </span>
  `,
  styles: `
    :host { display: inline-flex; flex: none; }
    .mdp { --s: 40px; position: relative; flex: none; width: var(--s); height: var(--s); border-radius: 50%; display: grid; place-items: center; isolation: isolate; overflow: hidden; background: conic-gradient(from 210deg, var(--m1), var(--m2), var(--m3), var(--m2), var(--m1)); box-shadow: 0 6px 14px -8px rgba(0, 0, 0, .55), inset 0 1px 0 rgba(255, 255, 255, .35); }
    .mdp::before { content: ''; position: absolute; inset: 11%; border-radius: 50%; z-index: -1; background: radial-gradient(circle at 34% 28%, var(--f1), var(--f2) 62%, var(--f3)); box-shadow: inset 0 2px 4px rgba(0, 0, 0, .25), inset 0 -2px 3px rgba(255, 255, 255, .15); }
    .mdp svg { width: 42%; height: 42%; color: var(--ink); filter: drop-shadow(0 1px 0 rgba(255, 255, 255, .25)); }
    .mdp-txt { font: 800 calc(var(--s) * .26) / 1 Inter, sans-serif; color: var(--ink); letter-spacing: -1px; text-shadow: 0 0 8px rgba(85, 216, 242, .9); }
    .mdp-txt-n { font-size: calc(var(--s) * .4); letter-spacing: 0; }
    .mdp-nv { position: absolute; bottom: 4%; left: 50%; transform: translateX(-50%); padding: 0 5px; border-radius: 99px; background: rgba(0, 0, 0, .55); color: #fff; font: 700 max(9px, calc(var(--s) * .12)) Inter, sans-serif; }
    .mdp-comum { --m1: #f0b68a; --m2: #b8693a; --m3: #6e3818; --f1: #f3c39c; --f2: #c27a48; --f3: #8a4a22; --ink: #3d1c08; }
    .mdp-rara { --m1: #ffffff; --m2: #b9bcc0; --m3: #6f7378; --f1: #fbfbfc; --f2: #c9ccd0; --f3: #8d9196; --ink: #2c2f33; }
    .mdp-epica { --m1: #fff0b8; --m2: #f2b234; --m3: #9a5d08; --f1: #ffe9a3; --f2: #f0b03a; --f3: #b0700f; --ink: #4a2a00; }
    .mdp-lendaria { --m1: #d9f6fb; --m2: #55D8F2; --m3: #2B6B78; --f1: #eefbfd; --f2: #8DB8C2; --f3: #2B6B78; --ink: #0f3a42; background: conic-gradient(from 0deg, #c3a6f7, #55D8F2, #6FE6C1, #f0b03a, #55D8F2, #c3a6f7); }
    .mdp-unica { --m1: #4a4d52; --m2: #141518; --m3: #2c2e33; --f1: #2a2c30; --f2: #121315; --f3: #050506; --ink: #55D8F2; }
    .mdp-unica svg { filter: drop-shadow(0 0 5px rgba(85, 216, 242, .85)); }
    .mdp-off { filter: grayscale(1) brightness(.7); opacity: .55; }
  `,
})
export class MedalhaPlana {
  readonly raridade = input('comum');
  readonly icone = input<string[]>([]);
  readonly texto = input<string | null>(null);
  readonly tamanho = input(40);
  readonly apagada = input(false);
  readonly nivel = input<string | null>(null);
  protected readonly rotulo = computed(() => this.texto() ?? '</' + '>');
}

@Component({
  selector: 'of-medalha',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[style.--s.px]': 'tamanho()' },
  template: `
    @for (k of chave(); track k) {
      <span class="mdl" [attr.data-medalha]="m().id" [attr.data-nivel]="m().nivel" [attr.data-paths]="paths()" [attr.data-forma]="m().forma" [attr.data-texto]="m().texto"></span>
    }
  `,
  styles: `
    :host { --s: 40px; display: inline-grid; place-items: center; flex: none; width: var(--s); height: var(--s); }
    .mdl, .mdl ::ng-deep img { display: block; width: 100%; height: 100%; }
  `,
})
export class Medalha {
  private readonly el = inject(ElementRef<HTMLElement>);
  readonly m = input.required<MedalhaPerfil>();
  readonly tamanho = input(40);
  protected readonly paths = computed(() => (this.m().icone ? JSON.stringify(this.m().icone) : null));
  protected readonly chave = computed(() => [`${this.m().id}|${this.m().nivel}`]);

  constructor() {
    afterRenderEffect(() => {
      this.chave();
      medalhas().then(api => api.preencher(this.el.nativeElement)).catch(() => {});
    });
  }
}

@Component({
  selector: 'of-medalha-3d',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (k of chave(); track k) {
      <div #palco class="m3d" [attr.data-medalha3d]="m().id" [attr.data-nivel]="m().nivel" [attr.data-paths]="paths()" [attr.data-forma]="m().forma"
        [attr.data-texto]="m().texto" [attr.data-verso]="verso()"></div>
    }
  `,
  styles: `
    :host { display: block; width: 100%; }
    .m3d { width: 100%; aspect-ratio: 1; cursor: grab; touch-action: none; }
    .m3d:active { cursor: grabbing; }
    .m3d ::ng-deep canvas { display: block; width: 100% !important; height: 100% !important; }
  `,
})
export class Medalha3d {
  readonly m = input.required<MedalhaPerfil>();
  readonly quem = input<string | null>(null);
  private readonly palco = viewChild<ElementRef<HTMLDivElement>>('palco');
  protected readonly paths = computed(() => (this.m().icone ? JSON.stringify(this.m().icone) : null));
  protected readonly chave = computed(() => [`${this.m().id}|${this.m().nivel}`]);
  protected readonly verso = computed(() => {
    const m = this.m();
    return JSON.stringify({ nome: m.nome, linha: m.linha, quem: this.quem() ?? '', data: m.em ? new Date(m.em).toLocaleDateString('pt-BR') : '' });
  });

  constructor() {
    afterRenderEffect(() => {
      this.chave();
      const el = this.palco()?.nativeElement;
      if (el && !el.dataset['feita']) medalhas().then(api => api.montar(el)).catch(() => {});
    });
  }

  virar(): void {
    const el = this.palco()?.nativeElement;
    if (el) medalhas().then(api => api.virar(el));
  }
}
