import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { capital, CATEGORIAS, InsigniasService, MedalhaPerfil, MinhaInsignia, perfil, RARIDADES } from '../core/insignias';
import { Icone } from '../shared/icone';
import { Medalha3d } from '../shared/medalha';

@Component({
  selector: 'of-insignia-nova',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, Medalha3d],
  template: `
    <dialog #dlg class="ign-dlg" (cancel)="$event.preventDefault(); fechar()" (click)="$event.target === dlg && fechar()">
      @if (atual(); as m) {
        @let p = medalha()!;
        <section class="ign" [attr.aria-label]="'Você conquistou a insígnia ' + m.insignia.nome">
          <button type="button" class="ign-fechar" aria-label="Fechar" (click)="fechar()"><of-icone nome="x" /></button>
          <div class="ign-palco"><of-medalha-3d #m3d [m]="p" [quem]="quem()" /></div>
          <span class="ign-selo">Parabéns!</span>
          <h2>Você conquistou a insígnia <b>{{ m.insignia.nome }}</b></h2>
          <span class="ign-raro">{{ raridades[m.insignia.raridade] }}@if (m.nivel) { · {{ capital(m.nivel) }} } · {{ categorias[m.insignia.categoria] }}</span>
          <p>{{ m.insignia.porque }}</p>
          <div class="ign-acoes">
            <button type="button" class="ign-btn" (click)="m3d.virar()"><of-icone nome="restaurar" /> Virar</button>
            <button type="button" class="ign-btn" [class.ign-on]="noPerfil(p.id)" (click)="alternarPerfil(p)">
              <of-icone [nome]="noPerfil(p.id) ? 'estrela-cheia' : 'estrela'" /> {{ noPerfil(p.id) ? 'No seu perfil' : 'Mostrar no perfil' }}
            </button>
            @if (i() < novas().length - 1) {
              <button type="button" class="ign-btn ign-pri" (click)="i.set(i() + 1)">Próxima ({{ i() + 2 }} de {{ novas().length }})</button>
            } @else {
              <button type="button" class="ign-btn ign-pri" (click)="fechar()">Fechar</button>
            }
          </div>
          <small class="ign-dica">Arraste a medalha para girar · toque em Virar para ver o verso</small>
        </section>
      }
    </dialog>
  `,
  styles: `
    .ign-dlg { width: min(460px, calc(100vw / var(--zoom, 1) - 24px)); max-width: none; max-height: calc(var(--vvh, 100dvh) - 24px); padding: 0; border: 0; border-radius: 22px; background: transparent; overflow-y: auto; }
    .ign-dlg::backdrop { background: rgba(14, 20, 24, .48); }
    .ign { position: relative; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 22px 26px; border: 1px solid var(--borda); border-radius: 22px; text-align: center; color: var(--tinta);
      background: radial-gradient(420px 320px at 50% 26%, color-mix(in srgb, var(--primario) 26%, transparent), transparent 70%), var(--superficie-solida); box-shadow: 0 40px 90px -30px rgba(0, 0, 0, .55); animation: ign-in .45s cubic-bezier(.16, 1, .3, 1) both; }
    @keyframes ign-in { from { opacity: 0; transform: translateY(18px) scale(.96); } }
    .ign-fechar { position: absolute; top: 12px; right: 12px; z-index: 2; display: grid; place-items: center; width: 34px; height: 34px; border: 0; border-radius: 50%; background: var(--neutro-fundo); color: inherit; font-size: 18px; cursor: pointer; }
    .ign-palco { width: min(260px, calc(62vw / var(--zoom, 1)), calc(34dvh / var(--zoom, 1))); }
    .ign-selo { margin-top: -6px; padding: 3px 12px; border-radius: 99px; background: var(--primario); color: var(--primario-texto); font-size: 12px; font-weight: 800; letter-spacing: .5px; text-transform: uppercase; animation: ign-pulo .6s cubic-bezier(.34, 1.56, .64, 1) .35s both; }
    @keyframes ign-pulo { from { opacity: 0; transform: scale(.5); } }
    .ign h2 { margin: 2px 0 0; font-size: 19px; font-weight: 600; line-height: 1.3; text-wrap: balance; }
    .ign h2 b { font-weight: 800; color: var(--acao); }
    .ign-raro { font-size: 12px; font-weight: 700; color: var(--tinta-2); }
    .ign p { margin: 4px 0 0; max-width: 36ch; font-size: 13.5px; line-height: 1.5; color: var(--tinta-2); }
    .ign-acoes { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 10px; }
    .ign-btn { display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 6px 14px; border: 1px solid var(--borda-forte); border-radius: 10px; background: transparent; color: inherit; font-family: inherit; font-size: 13px; font-weight: 600; cursor: pointer; transition: border-color var(--t-2) var(--curva), background var(--t-2) var(--curva); }
    .ign-btn:hover { border-color: var(--primario); }
    .ign-btn.ign-on { border-color: var(--primario); background: var(--ciano-fundo); color: var(--acao); }
    .ign-btn of-icone { font-size: 17px; }
    .ign-pri, .ign-pri:hover { border-color: var(--primario); background: var(--primario); color: var(--primario-texto); }
    .ign-dica { margin-top: 2px; font-size: 11.5px; color: var(--tinta-2); opacity: .8; }
    @media (max-width: 600px), (max-height: 540px) { .ign { padding: 16px 14px; } }
    @media (prefers-reduced-motion: reduce) { .ign, .ign-selo { animation: none; } }
  `,
})
export class InsigniaNova {
  private readonly servico = inject(InsigniasService);
  readonly novas = input.required<MinhaInsignia[]>();
  readonly quem = input<string | null>(null);
  readonly fechado = output<void>();
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  protected readonly raridades = RARIDADES;
  protected readonly categorias = CATEGORIAS;
  protected readonly capital = capital;
  protected readonly i = signal(0);
  protected readonly atual = computed(() => this.novas()[this.i()] ?? null);
  protected readonly medalha = computed(() => (this.atual() ? perfil(this.atual()!) : null));

  constructor() {
    effect(() => {
      const d = this.dlg().nativeElement;
      if (this.novas().length && !d.open) d.showModal();
    });
  }

  protected noPerfil(id: string): boolean {
    return this.servico.conquistasPerfil().destaque.some(d => d.id === id);
  }

  protected alternarPerfil(m: MedalhaPerfil): void {
    const p = this.servico.conquistasPerfil();
    const destaque = this.noPerfil(m.id) ? p.destaque.filter(d => d.id !== m.id) : [...p.destaque, m];
    this.servico.salvarPerfil({ mostrar: true, destaque });
  }

  protected fechar(): void {
    this.dlg().nativeElement.close();
    this.servico.marcarVistas();
    this.fechado.emit();
  }
}
