import { Injectable, signal } from '@angular/core';

type Tema = 'claro' | 'escuro';

@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly chave = 'omniflow.tema';
  readonly tema = signal<Tema>(document.documentElement.classList.contains('dark') ? 'escuro' : 'claro');

  alternar(): void {
    const novo: Tema = this.tema() === 'claro' ? 'escuro' : 'claro';
    this.tema.set(novo);
    document.documentElement.classList.toggle('dark', novo === 'escuro');
    try {
      localStorage.setItem(this.chave, novo);
    } catch {}
  }
}
