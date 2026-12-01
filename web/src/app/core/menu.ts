import { computed, Injectable, signal } from '@angular/core';

export type ModoMenu = 'recolhido' | 'fixo' | 'reduzido';

const CHAVE = 'omniflow.menu';

@Injectable({ providedIn: 'root' })
export class MenuService {
  readonly modo = signal<ModoMenu>(this.ler());
  readonly fixo = computed(() => this.modo() === 'fixo');
  readonly reduzido = computed(() => this.modo() === 'reduzido');

  definirModo(modo: ModoMenu): void {
    this.modo.set(modo);
    try {
      localStorage.setItem(CHAVE, modo);
    } catch {}
  }

  definirFixo(fixo: boolean): void {
    this.definirModo(fixo ? 'fixo' : 'recolhido');
  }

  alternar(): void {
    this.definirModo(this.modo() === 'fixo' ? 'reduzido' : 'fixo');
  }

  private ler(): ModoMenu {
    try {
      const valor = localStorage.getItem(CHAVE);
      if (valor === 'fixo' || valor === 'reduzido' || valor === 'recolhido') return valor;
      return 'recolhido';
    } catch {
      return 'recolhido';
    }
  }
}
