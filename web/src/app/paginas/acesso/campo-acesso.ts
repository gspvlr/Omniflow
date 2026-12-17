import { afterNextRender, Component, DestroyRef, effect, ElementRef, inject, input, model, signal, untracked, viewChild } from '@angular/core';
import { zoomTela } from '../../core/aparencia';
import { Icone, NomeIcone } from '../../shared/icone';

const medeCampo = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');

@Component({
  selector: 'of-campo-acesso',
  host: { '[attr.id]': 'null' },
  imports: [Icone],
  template: `
    <div class="cac">
      <div class="cac-topo">
        <label class="cac-rotulo" [for]="id()">{{ rotulo() }}</label>
        <ng-content select="[acao]" />
      </div>
      <div class="cac-caixa" [class.cac-invalido]="!!erro()" [class.cac-com-olho]="senha()" [class.cac-nativo]="nativo">
        <of-icone class="cac-icone" [nome]="icone()" />
        <input
          #campo
          [id]="id()"
          [type]="senha() && !visivel() ? 'password' : tipo()"
          [value]="valor()"
          [placeholder]="placeholder()"
          [attr.autocomplete]="autocomplete()"
          [attr.autofocus]="autofocus() ? '' : null"
          [attr.aria-invalid]="!!erro()"
          (input)="aoDigitar($any($event.target).value)"
          (keydown)="sincronizar(false, true)"
          (keyup)="sincronizar(false, false)"
          (click)="sincronizar(true, false)"
          (mouseup)="sincronizar(true, false)"
          (select)="sincronizar(false, false)"
          (scroll)="sincronizar(false, false)"
          (paste)="sincronizar(false, true)"
          (cut)="sincronizar(false, true)"
          (focus)="aoFocar()"
          (blur)="aoDesfocar()" />
        @if (!nativo) {
          <input #regua class="cac-regua" tabindex="-1" aria-hidden="true" readonly [type]="senha() && !visivel() ? 'password' : 'text'" />
          <span class="cac-cursor" [class.cac-cursor-visivel]="focado() && !selecionando()" [class.cac-digitando]="digitando()"
            [class.cac-cursor-deslizar]="deslizar()" [style.transform]="'translateX(' + cursorX() + 'px)'" aria-hidden="true"></span>
        }
        @if (senha()) {
          <button type="button" class="cac-olho" [attr.aria-label]="visivel() ? 'Ocultar senha' : 'Mostrar senha'"
            (mousedown)="$event.preventDefault()" (click)="alternarVisivel()">
            <of-icone [nome]="visivel() ? 'olho-fechado' : 'olho'" />
          </button>
        }
      </div>
      @if (erro()) { <small class="cac-erro">{{ erro() }}</small> }
    </div>
  `,
  styles: `
    .cac { display: flex; flex-direction: column; gap: 6px; overflow-x: clip; }
    .cac-topo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; }
    .cac-rotulo { font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); transition: color .45s var(--curva); }
    .cac:focus-within .cac-rotulo { color: var(--acao); }
    .cac-caixa { position: relative; display: flex; align-items: center; }
    .cac-icone { position: absolute; left: 12px; font-size: 16px; color: var(--tinta-2); pointer-events: none; transition: color .45s var(--curva); }
    .cac-caixa input { width: 100%; height: 44px; padding: 0 14px 0 40px; border-radius: 10px; border: 1px solid var(--borda-forte); background: var(--superficie-solida); color: var(--tinta); font: inherit; outline: none; caret-color: transparent; transition: border-color .45s var(--curva), box-shadow .55s var(--curva), background .45s var(--curva); }
    .cac-com-olho input { padding-right: 44px; }
    .cac-caixa input::-ms-reveal, .cac-caixa input::-ms-clear { display: none; }
    .cac-caixa input::placeholder { color: var(--tinta-2); opacity: .6; transition: opacity .45s var(--curva); }
    .cac-caixa input:focus::placeholder { opacity: .35; }
    .cac-caixa input:hover { border-color: var(--tinta-2); }
    .cac-caixa input:focus { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .cac-caixa:focus-within .cac-icone { color: var(--acao); }
    .cac-invalido input { border-color: var(--erro); }
    .cac-caixa .cac-regua { position: absolute; left: 0; top: 0; width: auto; min-width: 0; max-width: none; height: auto; padding: 0; border: 0; font: inherit; letter-spacing: inherit; font-kerning: inherit; font-variant-ligatures: inherit; field-sizing: content; visibility: hidden; pointer-events: none; box-shadow: none; transition: none; }
    .cac-cursor { position: absolute; left: 0; top: calc(50% - 9px); width: 2px; height: 18px; border-radius: 2px; background: var(--acao); opacity: 0; pointer-events: none; transition: opacity .2s var(--curva); }
    .cac-cursor-deslizar { transition: transform .09s var(--curva), opacity .2s var(--curva); }
    .cac-cursor-visivel { opacity: 1; animation: cac-piscar 1.2s ease-in-out .5s infinite; }
    .cac-cursor-visivel.cac-digitando { animation: none; }
    .cac-nativo input { caret-color: var(--acao); }
    .cac-olho { position: absolute; right: 6px; width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background .3s var(--curva), color .3s var(--curva); }
    .cac-olho:hover { background: var(--hover); color: var(--tinta); }
    .cac-erro { font-size: 13.5px; color: var(--erro); animation: cac-erro var(--dur-transicao) var(--curva) var(--atraso) backwards; }
    @keyframes cac-piscar { 0%, 45% { opacity: 1; } 60%, 90% { opacity: .2; } 100% { opacity: 1; } }
    @keyframes cac-erro { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }
    :host-context(:root.sem-animacao) .cac-caixa input { caret-color: var(--acao); }
    :host-context(:root.sem-animacao) .cac-cursor { display: none; }
    @media (prefers-reduced-motion: reduce) {
      .cac-caixa input { caret-color: var(--acao); }
      .cac-cursor { display: none; }
    }
  `,
})
export class CampoAcesso {
  readonly id = input.required<string>();
  readonly rotulo = input.required<string>();
  readonly icone = input<NomeIcone>('usuario');
  readonly tipo = input('text');
  readonly senha = input(false);
  readonly placeholder = input('');
  readonly autocomplete = input<string | null>(null);
  readonly autofocus = input(false);
  readonly erro = input<string | null>(null);
  readonly valor = model('');
  protected readonly nativo = !medeCampo || (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);
  protected readonly visivel = signal(false);
  protected readonly focado = signal(false);
  protected readonly selecionando = signal(false);
  protected readonly digitando = signal(false);
  protected readonly deslizar = signal(false);
  protected readonly cursorX = signal(41);

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly regua = viewChild<ElementRef<HTMLInputElement>>('regua');
  private pausa?: ReturnType<typeof setTimeout>;
  private quadro?: number;
  private destruido = false;

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      if (document.activeElement === this.campo().nativeElement) this.aoFocar();
      document.fonts?.ready.then(() => {
        if (!this.destruido && this.focado()) this.atualizarPosicao();
      });
    });
    effect(() => {
      this.valor();
      if (untracked(this.focado)) this.agendarPosicao();
    });
    destruir.onDestroy(() => {
      this.destruido = true;
      clearTimeout(this.pausa);
      if (this.quadro !== undefined) cancelAnimationFrame(this.quadro);
    });
  }

  protected aoFocar(): void {
    this.focado.set(true);
    this.deslizar.set(false);
    this.atualizarPosicao();
    this.agendarPosicao();
  }

  protected aoDesfocar(): void {
    this.focado.set(false);
    this.deslizar.set(false);
  }

  protected aoDigitar(texto: string): void {
    this.valor.set(texto);
    this.sincronizar(false, false);
    const el = this.campo().nativeElement;
    if (el.scrollWidth > el.clientWidth) this.agendarPosicao();
  }

  protected alternarVisivel(): void {
    this.visivel.update(v => !v);
    this.deslizar.set(false);
    this.atualizarPosicao();
    this.agendarPosicao();
  }

  protected sincronizar(comDeslize: boolean, aposQuadro: boolean): void {
    if (this.nativo) return;
    this.deslizar.set(comDeslize && this.focado());
    if (aposQuadro) this.agendarPosicao();
    else this.atualizarPosicao();
    this.digitando.set(true);
    clearTimeout(this.pausa);
    this.pausa = setTimeout(() => this.digitando.set(false), 600);
  }

  private agendarPosicao(): void {
    if (this.nativo) return;
    if (this.quadro !== undefined) cancelAnimationFrame(this.quadro);
    this.quadro = requestAnimationFrame(() => {
      this.quadro = undefined;
      if (!this.destruido) this.atualizarPosicao();
    });
  }

  private atualizarPosicao(): void {
    if (this.nativo) return;
    const regua = this.regua()?.nativeElement;
    if (!regua) return;
    const el = this.campo().nativeElement;
    const inicio = el.selectionStart ?? el.value.length;
    const fim = el.selectionEnd ?? inicio;
    const antes = el.value.slice(0, inicio);
    regua.type = this.senha() && !this.visivel() ? 'password' : 'text';
    regua.value = antes;
    const largura = antes ? regua.getBoundingClientRect().width / zoomTela() : 0;
    const estilo = getComputedStyle(el);
    const borda = parseFloat(estilo.borderLeftWidth) || el.clientLeft;
    const esquerda = parseFloat(estilo.paddingLeft);
    const direita = parseFloat(estilo.paddingRight);
    const minimo = borda + esquerda;
    const maximo = Math.max(minimo, borda + el.clientWidth - direita - 2);
    const x = minimo + largura - el.scrollLeft;
    this.cursorX.set(Math.min(Math.max(x, minimo), maximo));
    this.selecionando.set(inicio !== fim);
  }
}
