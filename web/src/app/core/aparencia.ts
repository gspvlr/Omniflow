import { Injectable, signal } from '@angular/core';

export interface Aparencia {
  lado: 'esquerda' | 'direita';
  tamanho: 'p' | 'm' | 'g';
  fonte: 'inter' | 'roboto' | 'sistema';
  compacto: boolean;
  variasPastas: boolean;
  reduzirAnimacoes: boolean;
}

const CHAVE = 'omniflow.aparencia';
export const APARENCIA_PADRAO: Aparencia = { lado: 'esquerda', tamanho: 'm', fonte: 'inter', compacto: false, variasPastas: true, reduzirAnimacoes: false };

function ler(): Aparencia {
  try {
    return { ...APARENCIA_PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') };
  } catch {
    return { ...APARENCIA_PADRAO };
  }
}

@Injectable({ providedIn: 'root' })
export class AparenciaService {
  readonly atual = signal<Aparencia>(ler());

  constructor() {
    this.aplicar(this.atual());
    const sincronizarAltura = () => this.atualizarAlturaVisual();
    window.visualViewport?.addEventListener('resize', sincronizarAltura);
    window.addEventListener('resize', sincronizarAltura);
  }

  definir(mudanca: Partial<Aparencia>): void {
    this.salvar({ ...this.atual(), ...mudanca });
  }

  restaurar(): void {
    this.salvar({ ...APARENCIA_PADRAO });
  }

  private salvar(aparencia: Aparencia): void {
    this.atual.set(aparencia);
    this.aplicar(aparencia);
    try {
      localStorage.setItem(CHAVE, JSON.stringify(aparencia));
    } catch {}
  }

  private aplicar(a: Aparencia): void {
    const raiz = document.documentElement;
    raiz.dataset['tamanho'] = a.tamanho;
    raiz.dataset['fonte'] = a.fonte;
    raiz.classList.toggle('menu-direita', a.lado === 'direita');
    raiz.classList.toggle('menu-compacto', a.compacto);
    raiz.classList.toggle('sem-animacao', a.reduzirAnimacoes);
    this.atualizarAlturaVisual();
  }

  private atualizarAlturaVisual(): void {
    const h = window.visualViewport?.height ?? innerHeight;
    document.documentElement.style.setProperty('--vvh', `${Math.round(h / zoomTela())}px`);
  }
}

const FATORES_ZOOM: Record<string, number> = { p: 0.92, g: 1.08 };

export function zoomTela(): number {
  return FATORES_ZOOM[document.documentElement.dataset['tamanho'] ?? ''] ?? 1;
}

export function caixaSemZoom(el: Element): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
  const z = zoomTela();
  const c = el.getBoundingClientRect();
  return { left: c.left / z, top: c.top / z, right: c.right / z, bottom: c.bottom / z, width: c.width / z, height: c.height / z };
}

export function telaSemZoom(): { largura: number; altura: number } {
  const z = zoomTela();
  const vv = window.visualViewport;
  return { largura: (vv?.width ?? innerWidth) / z, altura: (vv?.height ?? innerHeight) / z };
}
