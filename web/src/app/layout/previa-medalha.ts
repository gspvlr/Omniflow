import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MedalhaPerfil } from '../core/insignias';
import { Icone } from '../shared/icone';
import { Medalha3d } from '../shared/medalha';

@Component({
  selector: 'of-previa-medalha',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, Medalha3d],
  host: { '(document:keydown.escape)': 'fechado.emit()' },
  template: `
    <div class="pmd-fundo" (click)="fechado.emit()" aria-hidden="true"></div>
    <section class="pmd" role="dialog" [attr.aria-label]="'Medalha ' + m().nome">
      <button type="button" class="pmd-x" aria-label="Fechar" (click)="fechado.emit()"><of-icone nome="x" /></button>
      <div class="pmd-palco"><of-medalha-3d [m]="m()" [quem]="quem()" /></div>
      <strong>{{ m().nome }}</strong>
      <small>{{ m().linha }}</small>
      <span class="pmd-dica">arraste para girar · dois cliques mostram o verso</span>
    </section>
  `,
  styles: `
    .pmd-fundo { position: fixed; inset: 0; z-index: 2200; background: rgba(14, 20, 24, .45); backdrop-filter: blur(6px); animation: pmd-in var(--t-3) var(--curva); }
    .pmd { position: fixed; top: 50%; left: 50%; z-index: 2201; width: min(560px, calc(100vw - 32px), calc(100dvh - 80px)); display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px 18px 22px; translate: -50% -50%; border: 1px solid var(--borda); border-radius: 22px; text-align: center;
      background: radial-gradient(420px 320px at 50% 38%, color-mix(in srgb, var(--primario) 24%, transparent), transparent 70%), var(--superficie-solida); box-shadow: 0 40px 90px -30px rgba(0, 0, 0, .55); animation: pmd-in .45s cubic-bezier(.16, 1, .3, 1) both; }
    @keyframes pmd-in { from { opacity: 0; scale: .96; } }
    .pmd-x { position: absolute; top: 12px; right: 12px; z-index: 2; display: grid; place-items: center; width: 38px; height: 38px; border: 0; border-radius: 50%; background: var(--neutro-fundo); color: var(--tinta); font-size: 18px; cursor: pointer; }
    .pmd-palco { width: 78%; }
    .pmd strong { font-size: 18px; font-weight: 700; }
    .pmd small { color: var(--tinta-2); font-size: 12.5px; font-weight: 600; }
    .pmd-dica { margin-top: 4px; color: var(--tinta-2); font-size: 11.5px; opacity: .8; }
    @media (prefers-reduced-motion: reduce) { .pmd, .pmd-fundo { animation: none; } }
  `,
})
export class PreviaMedalha {
  readonly m = input.required<MedalhaPerfil>();
  readonly quem = input<string | null>(null);
  readonly fechado = output<void>();
}
