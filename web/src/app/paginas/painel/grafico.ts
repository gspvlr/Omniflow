import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import type { ECharts } from 'echarts';
import { Filtro } from './calculos-painel';
import { ConfigGrafico, ContextoGrafico, Montado, montarGrafico } from './graficos-painel';

let carga: Promise<typeof import('echarts')> | null = null;
const carregar = () => (carga ??= import('echarts'));

@Component({
  selector: 'of-grafico',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #alvo class="grf" [class.grf-pronto]="pronto()"></div>`,
  styles: `
    :host { display: block; flex: 1; min-height: 0; width: 100%; height: 100%; }
    .grf { width: 100%; height: 100%; opacity: 0; transition: opacity var(--t-3) var(--curva); }
    .grf-pronto { opacity: 1; }
  `,
})
export class Grafico {
  readonly config = input.required<ConfigGrafico>();
  readonly contexto = input.required<ContextoGrafico>();
  readonly mini = input(false);
  readonly filtrar = output<Filtro>();
  readonly menu = output<{ evento: MouseEvent; filtro: Filtro | null }>();

  private readonly alvo = viewChild.required<ElementRef<HTMLDivElement>>('alvo');
  protected readonly pronto = signal(false);
  private readonly tema = signal(0);
  private readonly estreito = signal(false);
  private grafico: ECharts | null = null;
  private montado: Montado | null = null;
  private anterior = '';

  constructor() {
    const destroy = inject(DestroyRef);
    let vivo = true;
    let ro: ResizeObserver | null = null;
    const mo = new MutationObserver(() => this.tema.update(n => n + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });

    afterNextRender(async () => {
      const ec = await carregar();
      if (!vivo) return;
      const el = this.alvo().nativeElement;
      this.grafico = ec.init(el, null, { renderer: this.mini() ? 'svg' : 'canvas' });
      this.grafico.on('click', p => {
        const f = this.montado?.clique?.(p as Parameters<NonNullable<Montado['clique']>>[0]);
        if (f) this.filtrar.emit(f);
      });
      this.grafico.on('contextmenu', p => {
        const evento = (p as { event?: { event?: MouseEvent } }).event?.event;
        if (!evento) return;
        evento.preventDefault();
        evento.stopPropagation();
        this.menu.emit({ evento, filtro: this.montado?.clique?.(p as Parameters<NonNullable<Montado['clique']>>[0]) ?? null });
      });
      ro = new ResizeObserver(() => {
        if (el.clientWidth > 0) this.estreito.set(el.clientWidth < 380);
        this.grafico?.resize();
      });
      ro.observe(el);
      if (el.clientWidth > 0) this.estreito.set(el.clientWidth < 380);
      this.pronto.set(true);
    });

    effect(() => {
      const cfg = this.config();
      const ctx = this.contexto();
      const mini = this.mini();
      const est = this.estreito();
      this.tema();
      if (!this.pronto() || !this.grafico) return;
      this.montado = montarGrafico(cfg, ctx, mini, est);
      const forma = `${cfg.tipo}|${cfg.medida}|${cfg.dim}|${cfg.periodo}|${est ? 1 : 0}`;
      this.grafico.setOption(this.montado.opcao, forma === this.anterior ? { replaceMerge: ['series', 'graphic', 'xAxis', 'yAxis'] } : { notMerge: true });
      this.anterior = forma;
    });

    destroy.onDestroy(() => {
      vivo = false;
      mo.disconnect();
      ro?.disconnect();
      this.grafico?.dispose();
    });
  }
}
