import { Component, computed, DestroyRef, ElementRef, inject, input, model, output, signal } from '@angular/core';
import { caixaSemZoom, telaSemZoom } from '../core/aparencia';
import { contem } from './filtros/filtros';
import { iniciais } from './formatos';
import { Icone } from './icone';

export interface Pessoa {
  id: number;
  nome: string;
  detalhe?: string | null;
}

let proximoId = 0;

@Component({
  selector: 'of-busca-pessoa',
  imports: [Icone],
  template: `
    @if (escolhida(); as p) {
      <div class="bps-token" [class.bps-desabilitado]="desabilitado()" [class.bps-sem-avatar]="!avatar()">
        @if (avatar()) { <span class="bps-avatar">{{ iniciais(p.nome) }}</span> }
        <span class="bps-nome"><strong>{{ p.nome }}</strong>@if (p.detalhe) { <small>{{ p.detalhe }}</small> }</span>
        @if (!desabilitado()) {
          <button type="button" class="bps-trocar" aria-label="Trocar a pessoa escolhida" (click)="trocar()"><of-icone nome="x" /></button>
        }
      </div>
    } @else {
      <div class="bps-campo" [class.bps-aberto]="aberto()" [class.bps-invalido]="invalido()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input type="text" role="combobox" autocomplete="off" [attr.aria-label]="rotulo()" [attr.aria-expanded]="aberto()" aria-autocomplete="list"
          [attr.aria-controls]="id" [attr.aria-activedescendant]="aberto() && encontradas().length ? id + '-' + ativa() : null"
          [placeholder]="placeholder()" [value]="busca()" [disabled]="desabilitado()"
          (input)="digitar($any($event.target).value)" (focus)="abrirLista()" (click)="abrirLista()" (blur)="aberto.set(false)" (keydown)="teclar($event)" />
      </div>
      @if (aberto()) {
        <ul #lista class="bps-lista pop-entrar" role="listbox" [id]="id" [attr.aria-label]="rotulo()" [style.top.px]="posicao().top" [style.left.px]="posicao().left" [style.width.px]="posicao().largura" [style.max-height.px]="posicao().altura">
          @for (p of encontradas(); track p.id; let i = $index) {
            <li role="option" [id]="id + '-' + i" [class.bps-ativa]="i === ativa()" [attr.aria-selected]="i === ativa()"
              (pointerdown)="$event.preventDefault()" (click)="escolher(p)" (mouseenter)="ativa.set(i)">
              @if (avatar()) { <span class="bps-avatar">{{ iniciais(p.nome) }}</span> }
              <span class="bps-nome"><strong>{{ p.nome }}</strong>@if (p.detalhe) { <small>{{ p.detalhe }}</small> }</span>
            </li>
          } @empty {
            <li class="bps-vazio">{{ vazio() }}{{ busca() ? ' com “' + busca() + '”' : '' }}.</li>
          }
          @if (total() > encontradas().length) {
            <li class="bps-mais">Mostrando {{ encontradas().length }} de {{ total() }}. Digite para filtrar.</li>
          }
        </ul>
      }
    }
  `,
  styles: `
    :host { position: relative; display: block; }
    .bps-campo { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--campo-fundo); transition: border-color var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva), background var(--t-2) var(--curva); }
    .bps-campo:hover { border-color: var(--tinta-2); }
    .bps-aberto, .bps-campo:focus-within { border-color: var(--acao); background: var(--superficie-solida); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .bps-invalido { border-color: var(--erro); }
    .bps-campo svg { width: 16px; height: 16px; flex: none; fill: none; stroke: var(--tinta-2); stroke-width: 2; stroke-linecap: round; }
    .bps-campo input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: var(--tinta); font: inherit; }
    .bps-lista { position: fixed; z-index: 90; margin: 0; padding: 4px; list-style: none; overflow-y: auto; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); scrollbar-width: thin; }
    .bps-lista li[role="option"] { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 8px; cursor: pointer; }
    .bps-ativa { background: var(--hover); }
    .bps-vazio, .bps-mais { padding: 10px 8px; font-size: 14px; color: var(--tinta-2); }
    .bps-mais { border-top: 1px solid var(--borda); }
    .bps-token { display: flex; align-items: center; gap: 10px; min-height: 38px; padding: 5px 6px 5px 6px; border: 1px solid color-mix(in srgb, var(--acao) 35%, var(--borda)); border-radius: 10px; background: var(--ciano-fundo); }
    .bps-sem-avatar { padding-left: 12px; }
    .bps-sem-avatar .bps-nome strong { font-size: 14.5px; font-weight: 500; }
    .bps-desabilitado { border-color: var(--borda); background: var(--neutro-fundo); }
    .bps-avatar { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--superficie-solida); color: var(--acao); font-size: 12.5px; font-weight: 700; border: 1px solid var(--borda); }
    .bps-nome { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.25; }
    .bps-nome strong { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bps-nome small { font-size: 13px; color: var(--tinta-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bps-trocar { width: 32px; height: 32px; flex: none; display: grid; place-items: center; border: 0; border-radius: 7px; background: transparent; color: var(--tinta-2); cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .bps-trocar:hover { background: var(--superficie-solida); color: var(--erro); }
  `,
})
export class BuscaPessoa {
  protected readonly posicao = signal({ top: 0, left: 0, largura: 0, altura: 300 });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    const atualizar = () => { if (this.aberto()) this.posicionar(); };
    const aoRolar = (e: Event) => {
      if (!this.aberto()) return;
      const t = e.target as Node | null;
      if (t instanceof Element && t.classList.contains('bps-lista')) return;
      this.posicionar();
    };
    window.visualViewport?.addEventListener('resize', atualizar);
    addEventListener('resize', atualizar);
    document.addEventListener('scroll', aoRolar, true);
    inject(DestroyRef).onDestroy(() => {
      window.visualViewport?.removeEventListener('resize', atualizar);
      removeEventListener('resize', atualizar);
      document.removeEventListener('scroll', aoRolar, true);
    });
  }

  private posicionar(): void {
    const caixa = caixaSemZoom(this.host);
    const tela = telaSemZoom();
    const largura = Math.min(tela.largura - 16, Math.max(caixa.width, Math.min(260, tela.largura - 16)));
    const abaixo = tela.altura - caixa.bottom - 12;
    const acima = caixa.top - 12;
    const emCima = abaixo < 180 && acima > abaixo;
    const altura = Math.min(300, Math.max(120, emCima ? acima : abaixo));
    this.posicao.set({
      top: Math.max(8, emCima ? caixa.top - altura - 6 : caixa.bottom + 6),
      left: Math.max(8, Math.min(caixa.left, tela.largura - largura - 8)),
      largura,
      altura,
    });
  }

  protected abrirLista(): void {
    this.posicionar();
    this.aberto.set(true);
  }

  readonly pessoas = input.required<Pessoa[]>();
  readonly valor = model<number | null>(null);
  readonly rotulo = input('Pessoa');
  readonly placeholder = input('Buscar por nome, login ou cargo');
  readonly desabilitado = input(false);
  readonly invalido = input(false);
  readonly vazio = input('Ninguém encontrado');
  readonly remota = input(false);
  readonly avatar = input(true);
  readonly buscou = output<string>();
  protected readonly id = `bps-${++proximoId}`;
  protected readonly busca = signal('');
  protected readonly aberto = signal(false);
  protected readonly ativa = signal(0);
  protected readonly iniciais = iniciais;
  protected readonly escolhida = computed(() => this.pessoas().find(p => p.id === this.valor()) ?? null);
  private readonly filtradas = computed(() => this.remota() ? this.pessoas() : this.pessoas().filter(p => contem(`${p.nome} ${p.detalhe ?? ''}`, this.busca())));
  protected readonly total = computed(() => this.filtradas().length);
  protected readonly encontradas = computed(() => this.filtradas().slice(0, 8));

  protected digitar(texto: string): void {
    this.busca.set(texto);
    this.buscou.emit(texto);
    this.ativa.set(0);
    if (!this.aberto()) this.abrirLista();
  }

  protected teclar(evento: KeyboardEvent): void {
    const n = this.encontradas().length;
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault();
      if (!this.aberto()) this.abrirLista();
      if (n) this.ativa.update(i => (i + (evento.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (evento.key === 'Enter' && this.aberto() && n) {
      evento.preventDefault();
      this.escolher(this.encontradas()[this.ativa()]);
    } else if (evento.key === 'Escape' && this.aberto()) {
      evento.preventDefault();
      evento.stopPropagation();
      this.aberto.set(false);
    }
  }

  protected escolher(p: Pessoa): void {
    this.valor.set(p.id);
    this.busca.set('');
    this.aberto.set(false);
  }

  protected trocar(): void {
    this.valor.set(null);
  }
}
