import { HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { finalize } from 'rxjs';

const JANELA_CLIQUE = 400;
const ESPERA = 260;
const LIMITE = 12000;
const OCUPAVEL = 'button.btn, button.btn-primario, .of-ocupavel';

@Injectable({ providedIn: 'root' })
export class ProgressoService {
  readonly visivel = signal(false);
  private pendentes = 0;
  private interacaoEm = 0;
  private origem: HTMLElement | null = null;
  private alvo: HTMLElement | null = null;
  private espera?: ReturnType<typeof setTimeout>;
  private limite?: ReturnType<typeof setTimeout>;

  interagiu(el: Element | null): void {
    this.interacaoEm = performance.now();
    this.origem = el?.closest<HTMLElement>(OCUPAVEL) ?? null;
  }

  daInteracao(): boolean {
    return performance.now() - this.interacaoEm < JANELA_CLIQUE;
  }

  iniciar(): void {
    if (this.pendentes++ > 0) return;
    const origem = this.origem;
    clearTimeout(this.limite);
    this.espera = setTimeout(() => {
      this.visivel.set(true);
      if (origem?.isConnected) {
        this.alvo = origem;
        origem.classList.add('is-busy');
        origem.setAttribute('aria-busy', 'true');
      }
    }, ESPERA);
    this.limite = setTimeout(() => this.zerar(), LIMITE);
  }

  terminar(): void {
    if (this.pendentes === 0 || --this.pendentes > 0) return;
    this.zerar();
  }

  private zerar(): void {
    this.pendentes = 0;
    clearTimeout(this.espera);
    clearTimeout(this.limite);
    this.visivel.set(false);
    this.alvo?.classList.remove('is-busy');
    this.alvo?.removeAttribute('aria-busy');
    this.alvo = null;
  }
}

export const progressoInterceptor: HttpInterceptorFn = (req, next) => {
  const progresso = inject(ProgressoService);
  if (!progresso.daInteracao()) return next(req);
  progresso.iniciar();
  return next(req).pipe(finalize(() => progresso.terminar()));
};
