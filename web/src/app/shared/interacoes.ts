import { caixaSemZoom, telaSemZoom } from '../core/aparencia';
import { afterNextRender, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router } from '@angular/router';
import { ProgressoService } from '../core/progresso';

const CLICAVEL = 'button, a[href], summary, label:has(> input[type="checkbox"], > input[type="radio"], > input[type="file"]), tr[tabindex], [tabindex="0"], [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="menuitemradio"], [role="radio"], [role="checkbox"], [role="switch"]';
const COM_DICA = '[data-dica], [title], [data-dica-titulo]';
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

interface Dica {
  titulo: string;
  corpo: string;
  data: { mes: string; dia: string } | null;
}

@Component({
  selector: 'of-interacoes',
  template: `
    <div class="prg" [class.prg-on]="progresso.visivel()" role="progressbar" aria-label="Carregando" [attr.aria-hidden]="!progresso.visivel()"></div>
    <div #balao class="dic" [class.dic-visivel]="visivel()" [class.dic-acima]="acima()" [class.dic-rica]="!!dica()?.corpo || !!dica()?.data" role="tooltip" aria-hidden="true">
      @if (dica(); as d) {
        @if (d.data) {
          <span class="dic-folha" aria-hidden="true"><span class="dic-mes">{{ d.data.mes }}</span><span class="dic-dia num">{{ d.data.dia }}</span></span>
        }
        <span class="dic-texto">
          @if (d.corpo) { <strong>{{ d.titulo }}</strong><span>{{ d.corpo }}</span> } @else { {{ d.titulo }} }
        </span>
      }
    </div>
  `,
  styles: `
    .prg { position: fixed; z-index: 4000; top: 0; left: 0; right: 0; height: 2px; overflow: hidden; pointer-events: none; opacity: 0; transition: opacity var(--t-2) var(--curva) 50ms; }
    .prg-on { opacity: 1; transition-delay: 0s; }
    .prg::before { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; border-radius: 0 2px 2px 0; background: linear-gradient(90deg, transparent, var(--acao) 30%, var(--primario) 70%, transparent); animation: prg-correr 1.1s cubic-bezier(.45, .05, .35, 1) infinite; }
    @keyframes prg-correr { from { transform: translateX(-100%); } to { transform: translateX(270%); } }
    .dic { position: fixed; z-index: 3000; top: 0; left: 0; max-width: min(300px, calc(100vw / var(--zoom, 1) - 16px)); display: flex; align-items: flex-start; gap: 10px; padding: 7px 11px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-elevada); color: var(--tinta); box-shadow: var(--sombra-elevada); font: 500 12.5px/1.5 var(--fonte); white-space: pre-line; pointer-events: none; opacity: 0; transform: translateY(6px) scale(.97); transform-origin: var(--ax, 50%) 0; transition: opacity var(--dur-pop) var(--curva), transform var(--dur-pop) var(--curva); }
    .dic-acima { transform: translateY(-6px) scale(.97); transform-origin: var(--ax, 50%) 100%; }
    .dic-visivel { opacity: 1; transform: none; }
    .dic-rica { padding: 11px 13px; border-radius: 13px; }
    .dic::after { content: ''; position: absolute; top: -6px; left: calc(var(--ax, 50%) - 6px); width: 10px; height: 10px; border-left: 1px solid var(--borda-forte); border-top: 1px solid var(--borda-forte); background: var(--superficie-elevada); transform: rotate(45deg); }
    .dic-acima::after { top: auto; bottom: -6px; border: 0; border-right: 1px solid var(--borda-forte); border-bottom: 1px solid var(--borda-forte); }
    .dic-texto { display: flex; flex-direction: column; gap: 2px; color: var(--tinta-2); }
    .dic-texto strong { color: var(--tinta); font-size: 14.5px; font-weight: 600; }
    .dic-folha { width: 40px; flex: none; overflow: hidden; border: 1px solid var(--borda-forte); border-radius: 8px; background: var(--superficie-solida); text-align: center; animation: dic-folha .45s cubic-bezier(.2, .9, .3, 1) .05s both; }
    .dic-mes { display: block; padding: 1px 0; background: var(--primario); color: var(--primario-texto); font-size: 11px; font-weight: 700; letter-spacing: .06em; }
    .dic-dia { display: block; padding: 2px 0 3px; color: var(--tinta); font-size: 17px; font-weight: 700; }
    @keyframes dic-folha { from { transform: perspective(200px) rotateX(-70deg); opacity: 0; } to { transform: none; opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .prg::before { animation-duration: 2.4s; } .dic, .dic-acima { transform: none; transition: opacity var(--t-1); } .dic-folha { animation: none; } }
  `,
})
export class Interacoes {
  protected readonly dica = signal<Dica | null>(null);
  protected readonly visivel = signal(false);
  protected readonly acima = signal(false);
  private readonly balao = viewChild.required<ElementRef<HTMLElement>>('balao');
  private alvo: HTMLElement | null = null;
  private espera?: ReturnType<typeof setTimeout>;
  private rolandoAte = 0;
  protected readonly progresso = inject(ProgressoService);

  constructor() {
    const destruir = inject(DestroyRef);
    const rotas = inject(Router).events.subscribe(e => {
      if (e instanceof NavigationStart) this.progresso.iniciar();
      else if (e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError) {
        this.progresso.terminar();
        this.progresso.interagiu(null);
      }
    });
    destruir.onDestroy(() => rotas.unsubscribe());
    afterNextRender(() => {
      const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('sem-animacao');
      const pressionar = (e: PointerEvent) => {
        this.progresso.interagiu(e.target as Element | null);
        this.pressionar(e, reduzido());
      };
      const tecla = (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') this.progresso.interagiu(e.target as Element | null);
      };
      const sobre = (e: PointerEvent) => this.sobre(e);
      const esconder = (e: PointerEvent) => {
        if (e.pointerType === 'touch') {
          const ajuda = (e.target as Element | null)?.closest<HTMLElement>('.cfg-ajuda[data-dica]');
          if (ajuda) {
            if (this.alvo === ajuda && this.visivel()) this.esconder();
            else {
              this.esconder();
              this.alvo = ajuda;
              this.mostrar(ajuda);
            }
            return;
          }
        }
        this.esconder();
      };
      const aoRolar = () => {
        this.rolandoAte = performance.now() + 160;
        if (this.alvo || this.visivel() || this.espera) this.esconder();
      };
      document.addEventListener('pointerdown', pressionar, { capture: true, passive: true });
      document.addEventListener('pointerover', sobre, { passive: true });
      document.addEventListener('keydown', tecla, { capture: true, passive: true });
      document.addEventListener('pointerdown', esconder, { capture: true, passive: true });
      document.addEventListener('scroll', aoRolar, { capture: true, passive: true });
      destruir.onDestroy(() => {
        clearTimeout(this.espera);
        document.removeEventListener('pointerdown', pressionar, { capture: true });
        document.removeEventListener('pointerover', sobre);
        document.removeEventListener('keydown', tecla, { capture: true });
        document.removeEventListener('pointerdown', esconder, { capture: true });
        document.removeEventListener('scroll', aoRolar, { capture: true });
      });
    });
  }

  private pressionar(e: PointerEvent, reduzido: boolean): void {
    if (e.button !== 0 || reduzido) return;
    const el = (e.target as Element | null)?.closest<HTMLElement>(CLICAVEL);
    if (!el || el.matches(':disabled, [aria-disabled="true"]')) return;
    const caixa = el.getBoundingClientRect();
    if (el.tagName !== 'TR' && (caixa.width > 900 || caixa.height > 320)) return;
    const escala = el.tagName === 'TR' ? 0.995 : caixa.width > 260 || caixa.height > 72 ? 0.985 : 0.96;
    const entrada = el.animate([{ scale: '1' }, { scale: String(escala) }], {
      duration: 150,
      easing: 'cubic-bezier(.32, .32, .2, 1)',
      fill: 'forwards',
    });
    const soltar = () => {
      removeEventListener('pointerup', soltar);
      removeEventListener('pointercancel', soltar);
      entrada.cancel();
      el.animate([{ scale: String(escala) }, { scale: '1' }], {
        duration: 320,
        easing: 'cubic-bezier(.3, .8, .3, 1.1)',
      });
    };
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);
  }

  private sobre(e: PointerEvent): void {
    if (e.pointerType === 'touch' || performance.now() < this.rolandoAte) return;
    const el = (e.target as Element | null)?.closest<HTMLElement>(COM_DICA) ?? null;
    if (el === this.alvo) return;
    if (this.alvo || this.visivel() || this.espera) this.esconder();
    if (!el || el.closest('.dic, input, textarea, select')) return;
    const texto = el.getAttribute('data-dica') ?? el.getAttribute('title');
    if (!texto?.trim()) return;
    if (el.hasAttribute('title')) {
      el.setAttribute('data-dica-titulo', el.getAttribute('title')!);
      el.removeAttribute('title');
    }
    this.alvo = el;
    this.espera = setTimeout(() => this.mostrar(el), 250);
  }

  private mostrar(el: HTMLElement): void {
    this.espera = undefined;
    if (!el.isConnected || this.alvo !== el) return;
    const texto = (el.getAttribute('data-dica') ?? el.getAttribute('data-dica-titulo') ?? '').trim();
    const [titulo, ...resto] = texto.split('\n');
    const data = /^(\d{4})-(\d{2})-(\d{2})/.exec(el.getAttribute('data-dica-data') ?? '');
    this.dica.set({ titulo, corpo: resto.join('\n').trim(), data: data ? { mes: MESES[+data[2] - 1], dia: data[3] } : null });
    requestAnimationFrame(() => {
      if (this.alvo !== el) return;
      const balao = this.balao().nativeElement;
      const caixa = caixaSemZoom(el);
      const tela = telaSemZoom();
      const largura = balao.offsetWidth;
      const altura = balao.offsetHeight;
      const acima = caixa.bottom + 10 + altura > tela.altura - 8;
      const esquerda = Math.max(8, Math.min(caixa.left + caixa.width / 2 - largura / 2, tela.largura - largura - 8));
      const topo = Math.max(8, Math.min(acima ? caixa.top - altura - 10 : caixa.bottom + 10, tela.altura - altura - 8));
      const seta = Math.min(Math.max(14, caixa.left + caixa.width / 2 - esquerda), largura - 14);
      balao.style.left = `${esquerda}px`;
      balao.style.top = `${topo}px`;
      balao.style.setProperty('--ax', `${seta}px`);
      this.acima.set(acima);
      this.visivel.set(true);
    });
  }

  private esconder(): void {
    if (!this.alvo && !this.visivel() && !this.espera) return;
    clearTimeout(this.espera);
    this.espera = undefined;
    if (this.alvo?.hasAttribute('data-dica-titulo')) {
      this.alvo.setAttribute('title', this.alvo.getAttribute('data-dica-titulo')!);
      this.alvo.removeAttribute('data-dica-titulo');
    }
    this.alvo = null;
    if (this.visivel()) this.visivel.set(false);
  }
}
