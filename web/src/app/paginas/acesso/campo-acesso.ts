import { Component, input, model, signal } from '@angular/core';
import { Icone, NomeIcone } from '../../shared/icone';

@Component({
  selector: 'of-campo-acesso',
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
          [id]="id()"
          [type]="senha() && !visivel() ? 'password' : tipo()"
          [value]="valor()"
          [placeholder]="placeholder()"
          [attr.autocomplete]="autocomplete()"
          [attr.autofocus]="autofocus() ? '' : null"
          [attr.aria-invalid]="!!erro()"
          (input)="valor.set($any($event.target).value)" />
        @if (senha()) {
          <button type="button" class="cac-olho" [attr.aria-label]="visivel() ? 'Ocultar senha' : 'Mostrar senha'" (click)="visivel.set(!visivel())">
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
    .cac-rotulo { font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cac-caixa { position: relative; display: flex; align-items: center; }
    .cac-icone { position: absolute; left: 12px; font-size: 16px; color: var(--tinta-2); pointer-events: none; transition: color .2s var(--curva); }
    .cac-caixa input { width: 100%; height: 44px; padding: 0 44px 0 40px; border-radius: 10px; border: 1px solid var(--borda-forte); background: var(--superficie-solida); color: var(--tinta); font: inherit; outline: none; transition: border-color .2s var(--curva), box-shadow .2s var(--curva); }
    .cac-caixa input::placeholder { color: var(--tinta-2); opacity: .6; }
    .cac-caixa input:hover { border-color: var(--tinta-2); }
    .cac-caixa input:focus { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .cac-caixa:focus-within .cac-icone { color: var(--acao); }
    .cac-invalido input { border-color: var(--erro); }
    .cac-olho { position: absolute; right: 6px; width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background .2s var(--curva), color .2s var(--curva); }
    .cac-olho:hover { background: var(--hover); color: var(--tinta); }
    .cac-erro { font-size: 12px; color: var(--erro); }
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
}
