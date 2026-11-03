import { Component, inject } from '@angular/core';
import { TemaService } from '../../core/tema';
import { Icone } from '../../shared/icone';

@Component({
  selector: 'of-tela-acesso',
  imports: [Icone],
  template: `
    <main class="acs">
      <div class="acs-pontos" aria-hidden="true"></div>
      <div class="acs-luz" aria-hidden="true"></div>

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
    .acs { position: relative; min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 40px 16px; overflow: hidden; }
    .acs-pontos { position: absolute; inset: 0; background-image: radial-gradient(circle, var(--borda-forte) 1px, transparent 1px); background-size: 24px 24px; opacity: .7; pointer-events: none; }
    .acs-luz { position: absolute; inset: -20%; pointer-events: none; filter: blur(40px); background:
      radial-gradient(26rem 20rem at 28% 34%, rgba(85, 216, 242, .26), transparent 70%),
      radial-gradient(22rem 18rem at 72% 38%, rgba(195, 166, 247, .22), transparent 70%),
      radial-gradient(24rem 18rem at 50% 78%, rgba(111, 230, 193, .20), transparent 70%);
      animation: acs-luz 1.2s var(--curva) both; }
    .acs-tema { position: absolute; top: 16px; right: 16px; z-index: 5; display: flex; gap: 4px; padding: 4px; border-radius: 999px; border: 1px solid var(--borda); background: var(--superficie); backdrop-filter: blur(10px); box-shadow: 0 4px 14px rgba(14, 20, 24, .08); }
    .acs-tema button { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 50%; background: transparent; color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background .2s var(--curva), color .2s var(--curva); }
    .acs-tema button:hover { color: var(--tinta); }
    .acs-tema .acs-tema-ativo { background: linear-gradient(135deg, var(--marca-ciano), var(--marca-menta)); color: #22272B; }
    .acs-centro { position: relative; width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
    .acs-copyright { font-size: 12px; color: var(--tinta-2); text-align: center; }
    @keyframes acs-luz { from { opacity: 0; } to { opacity: 1; } }
  `,
})
export class TelaAcesso {
  protected readonly tema = inject(TemaService);

  protected definir(tema: 'claro' | 'escuro'): void {
    if (this.tema.tema() !== tema) this.tema.alternar();
  }
}
