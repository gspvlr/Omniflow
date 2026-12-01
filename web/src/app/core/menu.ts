import { Injectable, signal } from '@angular/core';

const CHAVE = 'omniflow.menu';

@Injectable({ providedIn: 'root' })
export class MenuService {
  readonly fixo = signal(this.ler());

  definirFixo(fixo: boolean): void {
    this.fixo.set(fixo);
    try {
      localStorage.setItem(CHAVE, fixo ? 'fixo' : 'recolhido');
    } catch {}
  }

  alternar(): void {
    this.definirFixo(!this.fixo());
  }

  private ler(): boolean {
    try {
      return localStorage.getItem(CHAVE) === 'fixo';
    } catch {
      return false;
    }
  }
}
