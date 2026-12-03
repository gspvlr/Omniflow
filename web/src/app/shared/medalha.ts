import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Insignia, NIVEIS } from '../core/insignias';
import { Icone } from './icone';

@Component({
  selector: 'of-medalha',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  host: { '[style.--tam.px]': 'tamanho()', '[class]': 'classes()', '[attr.aria-hidden]': 'true' },
  template: `
    <span class="mdl-aro"><span class="mdl-face"><of-icone [nome]="insignia().icone" /></span></span>
    @if (rotuloNivel() && mostrarNivel()) { <span class="mdl-nivel">{{ rotuloNivel() }}</span> }
  `,
  styles: `
    :host { --tam: 64px; --tom: var(--primario); position: relative; display: inline-grid; place-items: center; width: var(--tam); height: calc(var(--tam) * 1.08); flex: none; }
    :host(.mdl-rara) { --tom: var(--lavanda-forte); }
    :host(.mdl-epica), :host(.mdl-n3) { --tom: var(--atencao); }
    :host(.mdl-lendaria) { --tom: var(--acao); }
    :host(.mdl-n1) { --tom: color-mix(in srgb, var(--atencao) 55%, var(--erro)); }
    :host(.mdl-n2) { --tom: var(--tinta-2); }
    .mdl-aro, .mdl-face { display: grid; place-items: center; clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%); }
    .mdl-aro { width: 100%; height: 100%; background: linear-gradient(150deg, color-mix(in srgb, var(--tom) 55%, var(--superficie-solida)), var(--tom) 55%, color-mix(in srgb, var(--tom) 70%, var(--tinta))); }
    .mdl-face { width: 80%; height: 80%; background: radial-gradient(circle at 35% 28%, color-mix(in srgb, var(--tom) 22%, var(--superficie-solida)), color-mix(in srgb, var(--tom) 48%, var(--superficie-solida)) 75%); color: color-mix(in srgb, var(--tom) 75%, var(--tinta)); font-size: calc(var(--tam) * .38); }
    :host(.mdl-lendaria) .mdl-aro { background: conic-gradient(from 210deg, var(--acao), var(--lavanda-forte), var(--atencao), var(--acao)); }
    :host(.mdl-bloqueada) { --tom: var(--tinta-2); }
    :host(.mdl-bloqueada) .mdl-aro { background: var(--neutro-fundo); }
    :host(.mdl-bloqueada) .mdl-face { background: color-mix(in srgb, var(--neutro-fundo) 60%, var(--superficie-solida)); color: var(--tinta-2); opacity: .7; }
    .mdl-nivel { position: absolute; bottom: -4px; left: 50%; translate: -50% 0; padding: 1px 7px; border-radius: 99px; background: var(--tom); color: var(--superficie-solida); font-size: max(10px, calc(var(--tam) * .14)); font-weight: 700; letter-spacing: .02em; white-space: nowrap; box-shadow: 0 0 0 2px var(--superficie-solida); }
  `,
})
export class Medalha {
  readonly insignia = input.required<Insignia>();
  readonly tamanho = input(64);
  readonly mostrarNivel = input(true);
  protected readonly rotuloNivel = computed(() => (this.insignia().conquistada ? NIVEIS[this.insignia().nivel] ?? '' : ''));
  protected readonly classes = computed(() => {
    const i = this.insignia();
    return i.conquistada ? `mdl-${i.raridade}${i.nivel > 0 ? ' mdl-n' + i.nivel : ''}` : 'mdl-bloqueada';
  });
}
