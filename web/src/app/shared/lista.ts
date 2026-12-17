import { afterRenderEffect, ChangeDetectionStrategy, Component, computed, DestroyRef, Directive, ElementRef, inject, input, model, output, viewChild } from '@angular/core';
import { zoomTela } from '../core/aparencia';
import { Icone } from './icone';

export interface Aba {
  id: string;
  rotulo: string;
  quantidade: number;
  destaque?: boolean;
}

export const OPCOES_POR_PAGINA = [0, 25, 50, 100];

export function tamanhoPagina(escolhido: number, automatico: number): number {
  return escolhido || automatico || 25;
}

@Directive({ selector: '[ofLinhasQueCabem]' })
export class LinhasQueCabem {
  readonly ofLinhasQueCabem = output<number>();

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let ultimo = 0;
    let quadro = 0;
    let caixa = '';
    let linha = 0;
    let cabecalho = 0;
    const medir = () => {
      quadro = 0;
      if (!el.clientHeight) return;
      const tamanho = `${el.offsetWidth}x${el.offsetHeight}`;
      if (tamanho !== caixa) {
        caixa = tamanho;
        linha = 0;
        cabecalho = 0;
      }
      if (!linha) {
        const z = zoomTela();
        cabecalho = (el.querySelector('thead')?.getBoundingClientRect().height ?? 0) / z;
        for (const l of [...el.querySelectorAll<HTMLElement>('tbody > tr')].slice(0, 12)) linha = Math.max(linha, l.getBoundingClientRect().height / z);
      }
      const cabem = Math.max(5, Math.floor((el.clientHeight - cabecalho - 2) / (linha || 60)));
      if (cabem !== ultimo) {
        ultimo = cabem;
        this.ofLinhasQueCabem.emit(cabem);
      }
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    const redimensionar = new ResizeObserver(agendar);
    redimensionar.observe(el);
    const mudar = new MutationObserver(() => {
      if (!linha) agendar();
    });
    mudar.observe(el, { childList: true, subtree: true });
    inject(DestroyRef).onDestroy(() => {
      redimensionar.disconnect();
      mudar.disconnect();
      cancelAnimationFrame(quadro);
    });
  }
}

export function pagina<T>(lista: T[], numero: number, porPagina: number): T[] {
  const atual = Math.min(numero, Math.max(1, Math.ceil(lista.length / porPagina)));
  return lista.slice((atual - 1) * porPagina, atual * porPagina);
}

export function baixarCsv(nome: string, cabecalhos: string[], linhas: (string | number | null | undefined)[][]): void {
  const celula = (valor: string | number | null | undefined): string => {
    let texto = valor === null || valor === undefined ? '' : String(valor);
    if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
    return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const conteudo = [cabecalhos, ...linhas].map(l => l.map(celula).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + conteudo], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `${nome}-${new Date().toLocaleDateString('sv-SE')}.csv` });
  link.click();
  URL.revokeObjectURL(url);
}

@Component({
  selector: 'of-abas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #trilho class="abs" role="tablist" [attr.aria-label]="rotulo()">
      <span class="abs-indicador" aria-hidden="true"></span>
      @for (aba of visiveis(); track aba.id) {
        <button type="button" role="tab" class="abs-aba" [class.abs-ativa]="ativa() === aba.id" [class.abs-destaque]="aba.destaque"
          [attr.aria-selected]="ativa() === aba.id" (click)="ativa.set(aba.id)">
          <span class="abs-rotulo">{{ aba.rotulo }}</span>
          <span class="abs-n num">{{ aba.quantidade }}</span>
        </button>
      }
    </div>
  `,
  styles: `
    .abs { position: relative; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 6px; padding: 5px; border-radius: 11px; background: var(--neutro-fundo); }
    .abs-indicador { position: absolute; top: 5px; left: 0; width: 0; height: calc(100% - 10px); border: 1px solid var(--borda-forte); border-radius: 8px; background: var(--superficie-solida); box-shadow: 0 1px 2px rgba(0, 0, 0, .06); pointer-events: none; transition: transform var(--dur-transicao) var(--curva), width var(--dur-transicao) var(--curva); }
    .abs-aba { position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 4px 12px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--tinta-2); font: inherit; font-weight: 500; cursor: pointer; transition: background var(--dur-micro) var(--curva), color var(--dur-micro) var(--curva); }
    .abs-aba:hover { background: color-mix(in srgb, var(--superficie-solida) 55%, transparent); color: var(--tinta); }
    .abs-ativa, .abs-ativa:hover { background: transparent; color: var(--tinta); }
    .abs-rotulo { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .abs-n { margin-left: auto; min-width: 24px; padding: 1px 6px; border-radius: 6px; background: var(--superficie-solida); font-size: 12.5px; text-align: center; }
    .abs-ativa .abs-n { background: var(--neutro-fundo); }
    .abs-destaque .abs-rotulo { color: var(--acao); font-weight: 600; }
    .abs-destaque .abs-n { background: var(--ciano-fundo); color: var(--acao); }
    @media (max-width: 900px) { .abs { display: flex; overflow-x: auto; scrollbar-width: none; } .abs-aba { flex: none; min-width: 140px; } }
    @media (max-width: 600px) { .abs { padding: 4px; gap: 4px; } .abs-aba { min-width: auto; min-height: 36px; padding: 4px 10px; gap: 6px; font-size: 13.5px; } }
  `,
})
export class Abas {
  readonly abas = input.required<Aba[]>();
  readonly rotulo = input('Visões');
  readonly ativa = model.required<string>();
  protected readonly visiveis = computed(() => this.abas().filter(a => !a.destaque || a.quantidade > 0 || a.id === this.ativa()));
  private readonly trilho = viewChild<ElementRef<HTMLElement>>('trilho');
  private quadro = 0;

  constructor() {
    let observado: HTMLElement | null = null;
    const agendar = () => {
      if (!this.quadro) this.quadro = requestAnimationFrame(() => {
        this.quadro = 0;
        this.posicionar();
      });
    };
    const observador = new ResizeObserver(agendar);
    inject(DestroyRef).onDestroy(() => {
      observador.disconnect();
      cancelAnimationFrame(this.quadro);
    });
    afterRenderEffect(() => {
      this.ativa();
      this.visiveis();
      const trilho = this.trilho()?.nativeElement;
      if (trilho && trilho !== observado) {
        if (observado) observador.unobserve(observado);
        observador.observe(trilho);
        observado = trilho;
      }
      this.posicionar();
    });
  }

  private posicionar(): void {
    const trilho = this.trilho()?.nativeElement;
    const ativa = trilho?.querySelector<HTMLElement>('.abs-ativa');
    const indicador = trilho?.querySelector<HTMLElement>('.abs-indicador');
    if (!trilho || !ativa || !indicador) return;
    indicador.style.width = `${ativa.offsetWidth}px`;
    indicador.style.transform = `translateX(${ativa.offsetLeft}px)`;
    if (trilho.scrollWidth > trilho.clientWidth) {
      const esq = ativa.offsetLeft - 8;
      const dir = ativa.offsetLeft + ativa.offsetWidth + 8;
      if (esq < trilho.scrollLeft) trilho.scrollLeft = Math.max(0, esq);
      else if (dir > trilho.scrollLeft + trilho.clientWidth) trilho.scrollLeft = dir - trilho.clientWidth;
    }
  }
}

@Component({
  selector: 'of-paginacao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `
    <nav class="pgn" aria-label="Paginação">
      <span class="pgn-faixa">{{ inicio() }}–{{ fim() }} de {{ total() }}</span>
      <label class="pgn-por" data-dica="Por página
Auto mostra exatamente as linhas que cabem na tela, sem rolagem.">
        <span>Por página</span>
        <span class="pgn-sel">
          <select class="num lista-suspensa" [value]="porPagina()" (change)="porPagina.set(+$any($event.target).value); pagina.set(1)">
            @for (n of opcoes; track n) { <option [value]="n" [selected]="n === porPagina()">{{ n === 0 ? (auto() > 0 ? 'Auto (' + auto() + ')' : 'Auto') : n }}</option> }
          </select>
          <of-icone nome="direita" />
        </span>
      </label>
      @if (paginas() > 1) {
        <span class="pgn-paginas">
          <button type="button" class="pgn-btn" aria-label="Página anterior" [disabled]="atual() === 1" (click)="pagina.set(atual() - 1)"><of-icone nome="esquerda" /></button>
          <span class="pgn-resumo num">{{ atual() }} / {{ paginas() }}</span>
          @for (p of botoes(); track $index) {
            @if (p === 0) { <span class="pgn-gap">…</span> }
            @else { <button type="button" class="pgn-btn pgn-num codigo" [class.pgn-atual]="p === atual()" [attr.aria-current]="p === atual() ? 'page' : null" (click)="pagina.set(p)">{{ p }}</button> }
          }
          <button type="button" class="pgn-btn" aria-label="Próxima página" [disabled]="atual() === paginas()" (click)="pagina.set(atual() + 1)"><of-icone nome="direita" /></button>
        </span>
      }
    </nav>
  `,
  styles: `
    .pgn { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; min-height: 48px; padding: 6px 16px; border-top: 1px solid var(--borda); font-size: 14.5px; color: var(--tinta-2); }
    .pgn-faixa { font-variant-numeric: tabular-nums; }
    .pgn-por { flex: 1; display: flex; align-items: center; gap: 8px; }
    .pgn-sel { position: relative; display: inline-flex; align-items: center; }
    .pgn-sel select { appearance: none; display: flex; align-items: center; min-width: 64px; height: 28px; padding: 0 26px 0 10px; border: 1px solid var(--borda-forte); border-radius: 8px; background: var(--superficie-solida); color: var(--tinta); font: inherit; font-size: 14.5px; font-weight: 600; cursor: pointer; transition: border-color var(--t-3) var(--curva); }
    .pgn-sel select:hover { border-color: var(--tinta-2); }
    .pgn-sel select:focus-visible { outline: 2px solid var(--acao); outline-offset: 1px; }
    .pgn-sel of-icone { position: absolute; right: 8px; font-size: 13.5px; transform: rotate(90deg); pointer-events: none; }
    @supports (appearance: base-select) { .pgn-sel select { appearance: base-select; padding-right: 8px; } .pgn-sel of-icone { display: none; } }
    .pgn-paginas { display: flex; align-items: center; gap: 2px; }
    .pgn-btn { min-width: 28px; height: 28px; display: grid; place-items: center; padding: 0 6px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--tinta-2); font-size: 13.5px; cursor: pointer; transition: background var(--t-3) var(--curva); }
    .pgn-btn:hover:not(:disabled) { background: var(--hover); color: var(--tinta); }
    .pgn-btn:disabled { opacity: .4; cursor: default; }
    .pgn-atual, .pgn-atual:hover:not(:disabled) { border-color: var(--acao); background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .pgn-gap { padding: 0 4px; }
    .pgn-resumo { display: none; padding: 0 6px; font-size: 13.5px; font-weight: 600; color: var(--tinta); }
    @media (max-width: 600px) { .pgn { padding: 6px 10px; gap: 6px 10px; } .pgn-por > span:first-child { display: none; } }
    @media (max-width: 520px) { .pgn-num, .pgn-gap { display: none; } .pgn-resumo { display: inline-block; } .pgn-btn { min-width: 36px; height: 36px; } }
  `,
})
export class Paginacao {
  readonly total = input.required<number>();
  readonly pagina = model(1);
  readonly porPagina = model(0);
  readonly auto = input(0);
  protected readonly tamanho = computed(() => tamanhoPagina(this.porPagina(), this.auto()));
  protected readonly opcoes = OPCOES_POR_PAGINA;
  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.total() / this.tamanho())));
  protected readonly atual = computed(() => Math.min(this.pagina(), this.paginas()));
  protected readonly inicio = computed(() => (this.total() === 0 ? 0 : (this.atual() - 1) * this.tamanho() + 1));
  protected readonly fim = computed(() => Math.min(this.atual() * this.tamanho(), this.total()));
  protected readonly botoes = computed(() => {
    const ultima = this.paginas();
    const atual = this.atual();
    const lista: number[] = [];
    for (let p = 1; p <= ultima; p++) {
      if (p === 1 || p === ultima || Math.abs(p - atual) <= 2) lista.push(p);
      else if (lista[lista.length - 1] !== 0) lista.push(0);
    }
    return lista;
  });
}
