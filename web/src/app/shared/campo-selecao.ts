import { Component, computed, DestroyRef, ElementRef, inject, input, model, signal } from '@angular/core';
import { caixaSemZoom, telaSemZoom } from '../core/aparencia';
import { contem, OpcaoFiltro } from './filtros/filtros';
import { Icone } from './icone';

@Component({
  selector: 'of-campo-selecao',
  imports: [Icone],
  template: `
    <div class="csl">
      <div class="csl-cab">
        <span class="csl-rotulo">{{ rotulo() }}</span>
        <span class="csl-conta num" [class.csl-conta-on]="marcados().length">{{ contagem() }}</span>
      </div>
      <div class="csl-campo">
        <label class="csl-busca" [class.csl-erro]="erro()">
          <of-icone nome="lupa" />
          <input type="search" autocomplete="off" role="combobox" aria-autocomplete="list" [attr.aria-expanded]="aberto()" [attr.aria-label]="placeholder()"
            [placeholder]="placeholder()" [value]="busca()" (input)="digitar($any($event.target).value)" (focus)="abrirLista()" (blur)="aberto.set(false)"
            (keydown)="tecla($event)" />
          @if (busca()) {
            <button type="button" class="csl-limpar" aria-label="Limpar busca" (pointerdown)="$event.preventDefault()" (click)="busca.set('')"><of-icone nome="x" /></button>
          }
        </label>
        @if (aberto()) {
          <div class="csl-lista pop-entrar" role="listbox" aria-multiselectable="true" [attr.aria-label]="rotulo()" [style.top.px]="posicao().top" [style.left.px]="posicao().left" [style.width.px]="posicao().largura" [style.max-height.px]="posicao().altura">
            @if (encontrados().length) {
              @if (encontrados().length > 1) {
                <button type="button" class="csl-opcao csl-todos" [class.csl-on]="todosEncontrados()" (pointerdown)="$event.preventDefault()" (click)="marcarEncontrados()">
                  <span class="csl-caixa">@if (todosEncontrados()) { <of-icone nome="check" /> }</span>
                  <b>{{ rotuloTodos() }}</b>
                </button>
              }
              @for (o of encontrados(); track o.id; let i = $index) {
                @let on = marcados().includes(o.id);
                <button type="button" role="option" class="csl-opcao" [class.csl-on]="on" [class.csl-ativa]="i === ativa()" [attr.aria-selected]="on"
                  (pointerdown)="$event.preventDefault()" (click)="alternar(o.id)">
                  <span class="csl-caixa">@if (on) { <of-icone nome="check" /> }</span>
                  <span class="csl-texto">{{ o.texto }}</span>
                </button>
              }
            } @else {
              <p class="csl-vazio">Nada encontrado para "{{ busca() }}".</p>
            }
          </div>
        }
      </div>
      @if (marcados().length) {
        <div class="csl-resumo">
          <span class="csl-caixa csl-caixa-on"><of-icone nome="check" /></span>
          <span class="csl-resumo-texto">
            <strong>{{ todos() ? todosTexto() : contagem() }}</strong>
            @if (!todos()) { <small>{{ primeiro() }}{{ marcados().length > 1 ? ' e mais ' + (marcados().length - 1) : '' }}</small> }
          </span>
          <button type="button" class="btn btn-fantasma csl-revisar" [attr.aria-expanded]="vendo()" (click)="vendo.set(!vendo())">{{ vendo() ? 'Recolher' : 'Revisar' }}</button>
        </div>
        @if (vendo()) {
          <div class="csl-escolhidos">
            @for (o of escolhidos(); track o.id) {
              <span class="csl-escolhido">
                <span>{{ o.texto }}</span>
                <button type="button" [attr.aria-label]="'Remover ' + o.texto" (click)="alternar(o.id)"><of-icone nome="x" /></button>
              </span>
            }
            <button type="button" class="csl-limpar-tudo" (click)="marcados.set([]); vendo.set(false)">Limpar seleção</button>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .csl { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .csl-cab { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .csl-rotulo { font-size: 12.5px; font-weight: 500; color: var(--tinta-2); }
    .csl-conta { font-size: 12px; color: var(--tinta-2); }
    .csl-conta-on { color: var(--acao); font-weight: 600; }
    .csl-campo { position: relative; }
    .csl-busca { display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 10px 0 12px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--campo-fundo); color: var(--tinta-2); transition: border-color var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva); }
    .csl-busca:hover { border-color: var(--tinta-2); }
    .csl-busca:focus-within { border-color: var(--acao); background: var(--superficie-solida); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .csl-erro { border-color: var(--erro); }
    .csl-busca of-icone { flex: none; font-size: 14px; }
    .csl-busca input { flex: 1; min-width: 0; border: 0; background: none; color: var(--tinta); font: inherit; outline: none; }
    .csl-busca input::-webkit-search-cancel-button { display: none; }
    .csl-limpar { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border: 0; border-radius: 6px; background: transparent; color: var(--tinta-2); font-size: 12px; cursor: pointer; }
    .csl-limpar:hover { background: var(--hover); color: var(--tinta); }
    .csl-lista { position: fixed; z-index: 90; overflow-y: auto; display: flex; flex-direction: column; gap: 1px; padding: 6px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); scrollbar-width: thin; }
    .csl-opcao { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 8px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; font-size: 13.5px; text-align: left; cursor: pointer; }
    .csl-opcao:hover, .csl-ativa { background: var(--hover); }
    .csl-on { color: var(--acao); font-weight: 600; }
    .csl-todos { border-bottom: 1px solid var(--borda); border-radius: 8px 8px 0 0; margin-bottom: 2px; }
    .csl-todos b { font-weight: 600; }
    .csl-texto { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .csl-caixa { width: 18px; height: 18px; flex: none; display: grid; place-items: center; border: 1.5px solid var(--borda-forte); border-radius: 5px; background: var(--superficie-solida); font-size: 12px; }
    .csl-on .csl-caixa, .csl-caixa-on { border-color: var(--primario); background: var(--primario); color: var(--primario-texto); }
    .csl-vazio { padding: 10px 8px; font-size: 13px; color: var(--tinta-2); }
    .csl-resumo { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 12px; border: 1px solid var(--borda); border-radius: 10px; background: var(--fundo); }
    .csl-resumo-texto { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .csl-resumo-texto strong { font-size: 13px; font-weight: 600; }
    .csl-resumo-texto small { font-size: 12px; color: var(--tinta-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .csl-revisar { height: 30px; padding: 0 10px; }
    .csl-escolhidos { display: flex; flex-wrap: wrap; gap: 6px; }
    .csl-escolhido { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; min-height: 30px; padding: 0 4px 0 10px; border: 1px solid var(--borda-forte); border-radius: 999px; background: var(--superficie-solida); font-size: 12.5px; }
    .csl-escolhido > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .csl-escolhido button { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; background: transparent; color: var(--tinta-2); font-size: 12px; cursor: pointer; }
    .csl-escolhido button:hover { background: var(--erro-fundo); color: var(--erro); }
    .csl-limpar-tudo { height: 28px; padding: 0 8px; border: 0; background: transparent; color: var(--acao); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
  `,
})
export class CampoSelecao {
  protected readonly posicao = signal({ top: 0, left: 0, largura: 0, altura: 300 });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    const atualizar = () => { if (this.aberto()) this.posicionar(); };
    const aoRolar = (e: Event) => {
      if (!this.aberto()) return;
      const t = e.target as Node | null;
      if (t instanceof Element && t.classList.contains('csl-lista')) return;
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
    const caixa = caixaSemZoom(this.host.querySelector('.csl-busca') ?? this.host);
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

  readonly rotulo = input.required<string>();
  readonly placeholder = input('Buscar');
  readonly opcoes = input.required<OpcaoFiltro[]>();
  readonly singular = input('selecionado');
  readonly plural = input('selecionados');
  readonly todosTexto = input('Todos');
  readonly erro = input(false);
  readonly marcados = model<string[]>([]);

  protected readonly busca = signal('');
  protected readonly aberto = signal(false);
  protected readonly vendo = signal(false);
  protected readonly ativa = signal(-1);
  protected readonly encontrados = computed(() => this.opcoes().filter(o => contem(o.texto, this.busca())));
  protected readonly escolhidos = computed(() => this.opcoes().filter(o => this.marcados().includes(o.id)));
  protected readonly todos = computed(() => this.opcoes().length > 0 && this.escolhidos().length === this.opcoes().length);
  protected readonly todosEncontrados = computed(() => this.encontrados().every(o => this.marcados().includes(o.id)));
  protected readonly primeiro = computed(() => this.escolhidos()[0]?.texto ?? '');
  protected readonly contagem = computed(() => `${this.marcados().length} ${this.marcados().length === 1 ? this.singular() : this.plural()}`);
  protected readonly rotuloTodos = computed(() => {
    const n = this.encontrados().length;
    if (this.busca()) return this.todosEncontrados() ? `Desmarcar os ${n} encontrados` : `Selecionar os ${n} encontrados`;
    return this.todosEncontrados() ? 'Desmarcar todos' : `Selecionar todos (${n})`;
  });

  protected digitar(valor: string): void {
    this.busca.set(valor);
    if (!this.aberto()) this.abrirLista();
    this.ativa.set(-1);
  }

  protected alternar(id: string): void {
    this.marcados.update(lista => (lista.includes(id) ? lista.filter(i => i !== id) : [...lista, id]));
    this.busca.set('');
  }

  protected marcarEncontrados(): void {
    const ids = this.encontrados().map(o => o.id);
    const marcar = !this.todosEncontrados();
    this.marcados.update(lista => (marcar ? [...new Set([...lista, ...ids])] : lista.filter(i => !ids.includes(i))));
  }

  protected tecla(evento: KeyboardEvent): void {
    const n = this.encontrados().length;
    if (evento.key === 'ArrowDown' && n) { evento.preventDefault(); if (!this.aberto()) this.abrirLista(); this.ativa.set((this.ativa() + 1) % n); }
    else if (evento.key === 'ArrowUp' && n) { evento.preventDefault(); this.ativa.set(this.ativa() <= 0 ? n - 1 : this.ativa() - 1); }
    else if (evento.key === 'Enter' && this.ativa() >= 0 && this.ativa() < n) { evento.preventDefault(); this.alternar(this.encontrados()[this.ativa()].id); }
    else if (evento.key === 'Escape' && this.aberto()) { evento.stopPropagation(); this.aberto.set(false); this.busca.set(''); }
  }
}

