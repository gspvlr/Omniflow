import { afterNextRender, Component, DestroyRef, ElementRef, inject, viewChild } from '@angular/core';
import { TemaService } from '../../core/tema';
import { Icone } from '../../shared/icone';

type Fumaca = { x: number; y: number; vx: number; vy: number; r: number; vida: number; cor: string };

const coresMarca = ['120, 180, 196', '130, 190, 170', '165, 150, 200'];
let primeiraEntrada = true;

@Component({
  selector: 'of-tela-acesso',
  imports: [Icone],
  template: `
    <main class="acs">
      <div class="acs-luz" [class.acs-luz-entrada]="entrada" aria-hidden="true"></div>
      <canvas #fumaca class="acs-fumaca" aria-hidden="true"></canvas>

      <div class="acs-tema" role="group" aria-label="Tema">
        <button type="button" [class.acs-tema-ativo]="tema.tema() === 'claro'" aria-label="Tema claro" title="Tema claro" (click)="definir('claro')">
          <of-icone nome="sol" />
        </button>
        <button type="button" [class.acs-tema-ativo]="tema.tema() === 'escuro'" aria-label="Tema escuro" title="Tema escuro" (click)="definir('escuro')">
          <of-icone nome="lua" />
        </button>
      </div>

      <div class="acs-centro">
        <ng-content />
        <p class="acs-copyright">© 2026 Omniflow · compras do pedido à entrega</p>
      </div>
    </main>
  `,
  styles: `
    .acs { position: relative; min-height: calc(100dvh / var(--zoom, 1)); display: flex; align-items: center; justify-content: center; padding: max(32px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left)); overflow: hidden; }
    .acs-luz { position: absolute; inset: 0; pointer-events: none; background:
      radial-gradient(42rem 30rem at 28% 28%, rgba(140, 203, 216, .11), rgba(140, 203, 216, .04) 45%, transparent 72%),
      radial-gradient(40rem 28rem at 72% 74%, rgba(185, 170, 221, .09), rgba(185, 170, 221, .03) 45%, transparent 72%); }
    .acs-luz-entrada { animation: acs-luz 2s var(--curva) both; }
    .acs-fumaca { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .acs-tema { position: absolute; top: max(12px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); z-index: 5; display: flex; gap: 4px; padding: 4px; border-radius: 999px; border: 1px solid var(--borda); background: var(--superficie-solida); box-shadow: var(--sombra); }
    .acs-tema button { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 50%; background: transparent; color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background .4s var(--curva), color .4s var(--curva); }
    .acs-tema button:hover { color: var(--tinta); }
    .acs-tema .acs-tema-ativo { background: var(--ciano-fundo); color: var(--acao); }
    .acs-centro { position: relative; width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
    .acs-copyright { font-size: 13.5px; color: var(--tinta-2); text-align: center; }
    @keyframes acs-luz { from { opacity: 0; } to { opacity: 1; } }
    @media (max-width: 560px), (max-height: 640px) { .acs { padding: calc(56px + env(safe-area-inset-top)) 12px max(20px, env(safe-area-inset-bottom)); } }
    @media (max-height: 480px) { .acs { align-items: flex-start; padding-top: calc(52px + env(safe-area-inset-top)); } }
  `,
})
export class TelaAcesso {
  protected readonly tema = inject(TemaService);
  protected readonly entrada = primeiraEntrada;
  private readonly tela = viewChild.required<ElementRef<HTMLCanvasElement>>('fumaca');
  private parar?: () => void;

  constructor() {
    primeiraEntrada = false;
    afterNextRender(() => this.iniciarFumaca());
    inject(DestroyRef).onDestroy(() => this.parar?.());
  }

  protected definir(tema: 'claro' | 'escuro'): void {
    if (this.tema.tema() !== tema) this.tema.alternar();
  }

  private iniciarFumaca(): void {
    if (matchMedia('(prefers-reduced-motion: reduce), (pointer: coarse)').matches || document.documentElement.classList.contains('sem-animacao')) return;
    const canvas = this.tela().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const nuvem: Fumaca[] = [];
    const guia = { x: 0, y: 0 };
    let alvo: { x: number; y: number } | null = null;
    let quadro = 0;
    let tom = 0;

    const medir = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const desenhar = () => {
      quadro = 0;
      if (document.hidden) return;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const escuro = document.documentElement.classList.contains('dark');

      if (alvo) {
        const ax = guia.x;
        const ay = guia.y;
        guia.x += (alvo.x - guia.x) * 0.14;
        guia.y += (alvo.y - guia.y) * 0.14;
        const dx = guia.x - ax;
        const dy = guia.y - ay;
        if (Math.hypot(dx, dy) > 0.3 && nuvem.length < 48) {
          tom = (tom + 0.01) % coresMarca.length;
          nuvem.push({
            x: guia.x, y: guia.y,
            vx: dx * 0.06 + (Math.random() - 0.5) * 0.3,
            vy: dy * 0.06 - 0.2 - Math.random() * 0.25,
            r: 12 + Math.random() * 10, vida: 1,
            cor: coresMarca[Math.floor(tom)],
          });
        }
      }

      for (let i = nuvem.length - 1; i >= 0; i--) {
        const p = nuvem[i];
        p.vida -= 0.011;
        if (p.vida <= 0) {
          nuvem.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.97;
        p.vy *= 0.985;
        p.r += 0.8;
        const alfa = p.vida * p.vida * (escuro ? 0.07 : 0.1);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(${p.cor}, ${alfa})`);
        g.addColorStop(1, `rgba(${p.cor}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const andando = alvo && Math.hypot(alvo.x - guia.x, alvo.y - guia.y) > 0.5;
      if (nuvem.length || andando) quadro = requestAnimationFrame(desenhar);
    };

    const mover = (e: PointerEvent) => {
      if (document.documentElement.classList.contains('sem-animacao')) return;
      if (!alvo) {
        guia.x = e.clientX;
        guia.y = e.clientY;
      }
      alvo = { x: e.clientX, y: e.clientY };
      if (!quadro) quadro = requestAnimationFrame(desenhar);
    };
    const sair = () => (alvo = null);

    medir();
    addEventListener('resize', medir, { passive: true });
    addEventListener('pointermove', mover, { passive: true });
    document.documentElement.addEventListener('pointerleave', sair, { passive: true });
    this.parar = () => {
      cancelAnimationFrame(quadro);
      removeEventListener('resize', medir);
      removeEventListener('pointermove', mover);
      document.documentElement.removeEventListener('pointerleave', sair);
    };
  }
}
