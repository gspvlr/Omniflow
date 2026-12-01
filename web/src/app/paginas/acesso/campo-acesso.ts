import { Component, ElementRef, input, model, signal, viewChild } from '@angular/core';
import { Icone, NomeIcone } from '../../shared/icone';

const medeCampo = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');
const seguraNativa = typeof CSS !== 'undefined' && CSS.supports('-webkit-text-security', 'disc');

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
      <div class="cac-caixa" [class.cac-invalido]="!!erro()">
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
          (input)="valor.set($any($event.target).value); moverCursor()"
          (keyup)="moverCursor()"
          (click)="moverCursor()"
          (select)="moverCursor()"
          (focus)="focado.set(true); moverCursor()"
          (blur)="focado.set(false)" />
        <span #espelho class="cac-espelho" [class.cac-espelho-oculto]="senha() && !visivel()" aria-hidden="true"></span>
        <input #regua class="cac-regua" tabindex="-1" aria-hidden="true" readonly [type]="senha() && !visivel() ? 'password' : 'text'" />
        <span class="cac-cursor" [class.cac-cursor-visivel]="focado() && !selecionando()" [class.cac-digitando]="digitando()"
          [style.transform]="'translateX(' + cursorX() + 'px)'" aria-hidden="true"></span>
        @if (senha()) {
          <button type="button" class="cac-olho" [attr.aria-label]="visivel() ? 'Ocultar senha' : 'Mostrar senha'" (click)="alternarVisivel()">
            <of-icone [nome]="visivel() ? 'olho-fechado' : 'olho'" />
          </button>
        }
      </div>
      @if (erro()) { <small class="cac-erro">{{ erro() }}</small> }
    </div>
  `,
  styles: `
    .cac { display: flex; flex-direction: column; gap: 6px; }
    .cac-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .cac-rotulo { font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); transition: color .45s var(--curva); }
    .cac:focus-within .cac-rotulo { color: var(--acao); }
    .cac-caixa { position: relative; display: flex; align-items: center; }
    .cac-icone { position: absolute; left: 12px; font-size: 16px; color: var(--tinta-2); pointer-events: none; transition: color .45s var(--curva); }
    .cac-caixa input { width: 100%; height: 44px; padding: 0 44px 0 40px; border-radius: 10px; border: 1px solid var(--borda-forte); background: var(--superficie-solida); color: var(--tinta); font: inherit; outline: none; caret-color: transparent; transition: border-color .45s var(--curva), box-shadow .55s var(--curva), background .45s var(--curva); }
    .cac-caixa input::placeholder { color: var(--tinta-2); opacity: .6; transition: opacity .45s var(--curva); }
    .cac-caixa input:focus::placeholder { opacity: .35; }
    .cac-caixa input:hover { border-color: var(--tinta-2); }
    .cac-caixa input:focus { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .cac-caixa:focus-within .cac-icone { color: var(--acao); }
    .cac-invalido input { border-color: var(--erro); }
    .cac-espelho { position: absolute; left: 0; top: 0; visibility: hidden; white-space: pre; font: inherit; pointer-events: none; }
    .cac-espelho-oculto { -webkit-text-security: disc; }
    .cac-caixa .cac-regua { position: absolute; left: 0; top: 0; width: auto; min-width: 0; height: auto; padding: 0; border: 0; font: inherit; letter-spacing: inherit; field-sizing: content; visibility: hidden; pointer-events: none; box-shadow: none; transition: none; }
    .cac-cursor { position: absolute; left: 0; top: calc(50% - 9px); width: 2px; height: 18px; border-radius: 2px; background: var(--acao); opacity: 0; pointer-events: none; transition: transform var(--t-2) var(--curva), opacity var(--t-3) var(--curva); }
    .cac-cursor-visivel { opacity: 1; animation: cac-piscar 1.2s ease-in-out .5s infinite; }
    .cac-cursor-visivel.cac-digitando { animation: none; }
    .cac-olho { position: absolute; right: 6px; width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background .3s var(--curva), color .3s var(--curva); }
    .cac-olho:hover { background: var(--hover); color: var(--tinta); }
    .cac-erro { font-size: 13.5px; color: var(--erro); animation: cac-erro .35s var(--curva) both; }
    @keyframes cac-piscar { 0%, 45% { opacity: 1; } 60%, 90% { opacity: .2; } 100% { opacity: 1; } }
    @keyframes cac-erro { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }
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
  protected readonly visivel = signal(false);
  protected readonly focado = signal(false);
  protected readonly selecionando = signal(false);
  protected readonly digitando = signal(false);
  protected readonly cursorX = signal(40);

  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly espelho = viewChild.required<ElementRef<HTMLSpanElement>>('espelho');
  private readonly regua = viewChild.required<ElementRef<HTMLInputElement>>('regua');
  private pausa?: ReturnType<typeof setTimeout>;

  protected alternarVisivel(): void {
    this.visivel.set(!this.visivel());
    this.moverCursor();
  }

  protected moverCursor(): void {
    requestAnimationFrame(() => {
      const el = this.campo().nativeElement;
      const inicio = el.selectionStart ?? el.value.length;
      const fim = el.selectionEnd ?? inicio;
      const oculto = el.type === 'password';
      const antes = el.value.slice(0, inicio);
      let largura: number;
      if (medeCampo) {
        const regua = this.regua().nativeElement;
        regua.type = el.type;
        regua.value = antes;
        largura = antes ? regua.getBoundingClientRect().width : 0;
      } else {
        this.espelho().nativeElement.textContent = oculto && !seguraNativa ? '•'.repeat(antes.length) : antes;
        largura = this.espelho().nativeElement.offsetWidth;
      }
      const estilo = getComputedStyle(el);
      const esquerda = parseFloat(estilo.paddingLeft);
      const limite = el.clientWidth - parseFloat(estilo.paddingRight);
      const x = el.clientLeft + esquerda + largura - el.scrollLeft;
      this.cursorX.set(Math.min(Math.max(x, el.clientLeft + esquerda), el.clientLeft + limite));
      this.selecionando.set(inicio !== fim);
      this.digitando.set(true);
      clearTimeout(this.pausa);
      this.pausa = setTimeout(() => this.digitando.set(false), 600);
    });
  }
}
