import { Injectable, signal } from '@angular/core';

type Tema = 'claro' | 'escuro';
export type EscolhaTema = Tema | 'sistema';

const sistema = matchMedia('(prefers-color-scheme: dark)');

@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly chave = 'omniflow.tema';
  readonly tema = signal<Tema>(document.documentElement.classList.contains('dark') ? 'escuro' : 'claro');
  readonly escolha = signal<EscolhaTema>(this.lerEscolha());

  constructor() {
    sistema.addEventListener('change', () => {
      if (this.escolha() === 'sistema') this.aplicar(sistema.matches ? 'escuro' : 'claro');
    });
  }

  alternar(): void {
    this.escolher(this.tema() === 'claro' ? 'escuro' : 'claro');
  }

  escolher(escolha: EscolhaTema): void {
    this.escolha.set(escolha);
    try {
      localStorage.setItem(this.chave, escolha);
    } catch {}
    this.aplicar(escolha === 'sistema' ? (sistema.matches ? 'escuro' : 'claro') : escolha);
  }

  private aplicar(novo: Tema): void {
    if (novo === this.tema()) return;
    const aplicar = () => {
      this.tema.set(novo);
      document.documentElement.classList.toggle('dark', novo === 'escuro');
    };
    if ('startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('sem-animacao')) document.startViewTransition(aplicar).ready.catch(() => {});
    else aplicar();
  }

  private lerEscolha(): EscolhaTema {
    try {
      const salvo = localStorage.getItem(this.chave);
      if (salvo === 'escuro' || salvo === 'sistema') return salvo;
    } catch {}
    return 'claro';
  }
}
