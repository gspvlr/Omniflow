import { ApplicationRef, signal } from '@angular/core';
import { caixaSemZoom, zoomTela } from '../core/aparencia';

export interface Bloco {
  chave: string;
  largura: number;
  altura: number;
  x: number;
  y: number;
}

export type Tamanho = { largura: number; altura: number };

const CURVA = 'cubic-bezier(.32, .32, .2, 1)';
const limite = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function limitar(largura: number, altura: number): Tamanho {
  return { largura: Math.min(12, Math.max(2, Math.round(largura) || 2)), altura: Math.min(6, Math.max(1, Math.round(altura) || 1)) };
}

const colide = (a: Bloco, b: Bloco) => a.x < b.x + b.largura && b.x < a.x + a.largura && a.y < b.y + b.altura && b.y < a.y + a.altura;
const ordenar = (blocos: Bloco[]) => [...blocos].sort((a, b) => a.y - b.y || a.x - b.x);

export function encaixar(blocos: Bloco[], novo: Omit<Bloco, 'x' | 'y'>): Bloco {
  for (let y = 0; ; y++) {
    for (let x = 0; x <= 12 - novo.largura; x++) {
      const candidato = { ...novo, x, y };
      if (!blocos.some(b => colide(b, candidato))) return candidato;
    }
  }
}

export function resolver(blocos: Bloco[], fixo?: Bloco): Bloco[] {
  const postos: Bloco[] = fixo ? [fixo] : [];
  for (const b of ordenar(blocos.filter(x => x.chave !== fixo?.chave))) {
    let y = b.y;
    while (postos.some(p => colide(p, { ...b, y }))) y++;
    postos.push({ ...b, y });
  }
  const assentados: Bloco[] = [];
  for (const b of ordenar(postos)) {
    let y = b.y;
    while (y > 0 && !assentados.some(p => colide(p, { ...b, y: y - 1 }))) y--;
    assentados.push({ ...b, y });
  }
  return assentados;
}

export function montar(chaves: (string | [string, number, number])[], tamanho: (chave: string) => Tamanho): Bloco[] {
  return chaves.reduce<Bloco[]>((lista, c) => {
    const [chave, largura, altura] = typeof c === 'string' ? [c, tamanho(c).largura, tamanho(c).altura] : c;
    return [...lista, encaixar(lista, { chave, largura, altura })];
  }, []);
}

export function validar(salvo: unknown, tamanho: (chave: string) => Tamanho | undefined): Bloco[] | null {
  if (!Array.isArray(salvo)) return null;
  const vistos = new Set<string>();
  const validos = salvo.filter((b): b is Bloco => !!b && typeof b.chave === 'string' && !!tamanho(b.chave) && !vistos.has(b.chave) && !!vistos.add(b.chave));
  const blocos = validos.map(b => ({ chave: b.chave, ...limitar(Number(b.largura) || tamanho(b.chave)!.largura, Number(b.altura) || tamanho(b.chave)!.altura), x: b.x, y: b.y }));
  const comPosicao = blocos.every(b => Number.isInteger(b.x) && Number.isInteger(b.y) && b.x >= 0 && b.y >= 0 && b.x + b.largura <= 12);
  return resolver(comPosicao ? blocos : blocos.reduce<Bloco[]>((lista, b) => [...lista, encaixar(lista, b)], []));
}

export function linhasDe(blocos: Bloco[]): number {
  return Math.max(0, ...blocos.map(b => b.y + b.altura));
}

export class GradeBlocos {
  readonly layout;
  readonly podeDesfazer = signal(false);
  readonly arrastando = signal<string | null>(null);
  readonly redimensionando = signal<string | null>(null);
  private historico: Bloco[][] = [];
  private ocupado = false;

  constructor(
    private readonly app: ApplicationRef,
    private readonly classes: { grade: string; bloco: string; ignorar: string },
    private readonly gravar: (blocos: Bloco[]) => void,
    inicial: Bloco[],
  ) {
    this.layout = signal<Bloco[]>(inicial);
  }

  limparHistorico(): void {
    this.historico = [];
    this.podeDesfazer.set(false);
  }

  mudar(novo: Bloco[]): void {
    this.historico.push(this.layout());
    if (this.historico.length > 30) this.historico.shift();
    this.podeDesfazer.set(true);
    this.animar(() => this.layout.set(novo));
    this.gravar(novo);
  }

  desfazer(): void {
    const anterior = this.historico.pop();
    this.podeDesfazer.set(this.historico.length > 0);
    if (!anterior) return;
    this.animar(() => this.layout.set(anterior));
    this.gravar(anterior);
  }

  private medir(el: HTMLElement, b: Bloco) {
    const grade = el.parentElement!;
    const vao = parseFloat(getComputedStyle(grade).columnGap) || 0;
    const caixa = caixaSemZoom(el);
    return { grade, vao, caixa, linha: (caixa.height - (b.altura - 1) * vao) / b.altura, coluna: (caixa.width - (b.largura - 1) * vao) / b.largura };
  }

  private umaColuna(grade: HTMLElement): boolean {
    return getComputedStyle(grade).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length < 2;
  }

  private acompanhar(mover: (e: PointerEvent) => void, fim: () => void): void {
    this.ocupado = true;
    const encerrar = () => {
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', encerrar);
      removeEventListener('pointercancel', encerrar);
      this.ocupado = false;
      fim();
    };
    addEventListener('pointermove', mover);
    addEventListener('pointerup', encerrar);
    addEventListener('pointercancel', encerrar);
  }

  iniciarRedim(evento: PointerEvent, b: Bloco, modo: 'x' | 'y' | 'xy'): void {
    if (evento.button !== 0 || this.ocupado) return;
    const el = (evento.currentTarget as HTMLElement).closest<HTMLElement>(this.classes.bloco)!;
    if (this.umaColuna(el.parentElement!)) return;
    evento.preventDefault();
    const z = zoomTela();
    const { grade, vao, caixa, linha, coluna } = this.medir(el, b);
    const passoX = coluna + vao;
    const passoY = linha + vao;
    const maximo = 12 - b.x;
    const base = this.layout();
    const x0 = evento.clientX / z;
    const y0 = evento.clientY / z;
    grade.style.setProperty('--linha', `${linha}px`);
    this.historico.push(this.layout());
    this.podeDesfazer.set(true);
    this.redimensionando.set(b.chave);
    const previa = (largura: number, altura: number) => {
      el.style.setProperty('--gw', `${largura * passoX - vao}px`);
      el.style.setProperty('--gh', `${altura * passoY - vao}px`);
    };
    previa(b.largura, b.altura);
    this.acompanhar(e => {
      const w = modo === 'y' ? caixa.width : limite(caixa.width + e.clientX / z - x0, 2 * passoX - vao, maximo * passoX - vao);
      const h = modo === 'x' ? caixa.height : limite(caixa.height + e.clientY / z - y0, linha, 6 * passoY - vao);
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      const novo = limitar((w + vao) / passoX, (h + vao) / passoY);
      const atual = this.layout().find(x => x.chave === b.chave)!;
      if (atual.largura === novo.largura && atual.altura === novo.altura) return;
      previa(novo.largura, novo.altura);
      this.animar(() => this.layout.set(resolver(base, { ...b, ...novo })), b.chave);
    }, () => {
      this.animar(() => {
        el.style.width = el.style.height = '';
        el.style.removeProperty('--gw');
        el.style.removeProperty('--gh');
        grade.style.removeProperty('--linha');
        this.redimensionando.set(null);
      });
      this.gravar(this.layout());
    });
  }

  redimTeclado(evento: KeyboardEvent, b: Bloco): void {
    const dx = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
    const dy = evento.key === 'ArrowDown' ? 1 : evento.key === 'ArrowUp' ? -1 : 0;
    if (!dx && !dy) return;
    evento.preventDefault();
    const novo = limitar(Math.min(12 - b.x, b.largura + dx), b.altura + dy);
    if (novo.largura === b.largura && novo.altura === b.altura) return;
    this.mudar(resolver(this.layout(), { ...b, ...novo }));
  }

  iniciarArrasto(evento: PointerEvent, b: Bloco): void {
    if (evento.button !== 0 || this.ocupado || (evento.target as HTMLElement).closest(this.classes.ignorar)) return;
    const chave = b.chave;
    const el = (evento.currentTarget as HTMLElement).closest<HTMLElement>(this.classes.bloco)!;
    const grade = el.parentElement!;
    if (this.umaColuna(grade)) return;
    const z = zoomTela();
    const x0 = evento.clientX / z;
    const y0 = evento.clientY / z;
    let ativo = false;
    let offX = 0;
    let offY = 0;
    let dx = 0;
    let dy = 0;
    let passoX = 0;
    let passoY = 0;
    const base = this.layout();
    const seguir = (e: PointerEvent) => {
      const c = caixaSemZoom(el);
      dx = e.clientX / z - offX - (c.left - dx);
      dy = e.clientY / z - offY - (c.top - dy);
      el.style.setProperty('--dx', `${dx}px`);
      el.style.setProperty('--dy', `${dy}px`);
    };
    this.acompanhar(e => {
      if (!ativo) {
        if (Math.hypot(e.clientX / z - x0, e.clientY / z - y0) < 5) return;
        ativo = true;
        const { vao, caixa, linha, coluna } = this.medir(el, b);
        passoX = coluna + vao;
        passoY = linha + vao;
        offX = x0 - caixa.left;
        offY = y0 - caixa.top;
        grade.style.setProperty('--linha', `${linha}px`);
        this.historico.push(this.layout());
        this.podeDesfazer.set(true);
        this.arrastando.set(chave);
        this.app.tick();
      }
      seguir(e);
      const area = caixaSemZoom(grade);
      const x = limite(Math.round((e.clientX / z - offX - area.left) / passoX), 0, 12 - b.largura);
      const y = Math.max(0, Math.round((e.clientY / z - offY - area.top + grade.scrollTop) / passoY));
      const novo = resolver(base, { ...b, x, y });
      if (JSON.stringify(novo) === JSON.stringify(this.layout())) return;
      this.animar(() => this.layout.set(novo), chave);
      seguir(e);
    }, () => {
      if (!ativo) return;
      this.animar(() => {
        el.style.removeProperty('--dx');
        el.style.removeProperty('--dy');
        grade.style.removeProperty('--linha');
        this.arrastando.set(null);
      });
      this.gravar(this.layout());
    });
  }

  moverTeclado(evento: KeyboardEvent, b: Bloco): void {
    const dx = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
    const dy = evento.key === 'ArrowDown' ? 1 : evento.key === 'ArrowUp' ? -1 : 0;
    if (!dx && !dy) return;
    evento.preventDefault();
    this.mudar(resolver(this.layout(), { ...b, x: limite(b.x + dx, 0, 12 - b.largura), y: Math.max(0, b.y + dy) }));
  }

  animar(aplicar: () => void, fora?: string): void {
    const blocos = () => [...document.querySelectorAll<HTMLElement>(`${this.classes.grade} > [data-bloco]`)].filter(e => e.dataset['bloco'] !== fora);
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('sem-animacao');
    const antes = new Map(parado ? [] : blocos().map(e => [e.dataset['bloco']!, caixaSemZoom(e)]));
    aplicar();
    this.app.tick();
    if (parado) return;
    for (const e of blocos()) {
      const a = antes.get(e.dataset['bloco']!);
      if (!a) continue;
      e.getAnimations().forEach(x => x.cancel());
      const d = caixaSemZoom(e);
      if (Math.abs(a.left - d.left) < 1 && Math.abs(a.top - d.top) < 1 && Math.abs(a.width - d.width) < 1 && Math.abs(a.height - d.height) < 1) continue;
      e.animate([
        { translate: `${a.left - d.left}px ${a.top - d.top}px`, width: `${a.width}px`, height: `${a.height}px` },
        { translate: '0 0', width: `${d.width}px`, height: `${d.height}px` },
      ], { duration: 340, easing: CURVA });
    }
  }
}
