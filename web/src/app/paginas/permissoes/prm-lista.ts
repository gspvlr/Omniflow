import { Component, computed, input, output, signal } from '@angular/core';
import { PessoaOpcao } from '../../core/modelos';
import { contem } from '../../shared/filtros/filtros';
import { iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';

@Component({
  selector: 'of-prm-lista',
  imports: [Icone],
  template: `
    <div class="pl-topo">
      <ng-content select="[topo]" />
      <span class="pl-titulo">{{ titulo() }}</span>
      @if (!corpo()) {
        <label class="pl-busca"><of-icone nome="lupa" /><input type="search" placeholder="Nome ou login" autocomplete="off" [attr.aria-label]="'Buscar ' + titulo()" [value]="busca()" (input)="busca.set($any($event.target).value)" /></label>
      } @else {
        <ng-content select="[busca]" />
      }
    </div>
    <div class="pl-lista">
      @if (corpo()) {
        <ng-content select="[corpo]" />
      } @else {
        @if (multipla() && mostrarTodos() && visiveis().length) {
          @let marcados = quantosMarcados();
          <button type="button" class="pl-todos" (click)="todos.emit(visiveis().map(u => u.id))">
            <span class="pl-cx" [class.pl-on]="marcados === visiveis().length" [class.pl-mix]="marcados > 0 && marcados < visiveis().length"></span>Selecionar todos
          </button>
        }
        @for (u of visiveis(); track u.id) {
          @let on = selecionados().includes(u.id);
          <button type="button" class="pl-pessoa" [class.pl-multi]="multipla()" [class.pl-ativa]="on" [attr.aria-pressed]="on" (click)="alternar.emit(u.id)">
            @if (multipla()) { <span class="pl-cx" [class.pl-on]="on"></span> }
            <span class="pl-av">{{ iniciais(u.nome) }}</span>
            <span class="pl-txt"><b>{{ u.nome }}</b><small>{{ u.login }}{{ u.cargo ? ' · ' + u.cargo : '' }}</small></span>
            @if (pendente()?.(u.id)) { <span class="pl-pend" aria-label="Alterações não salvas"></span> }
          </button>
        } @empty {
          <p class="pl-vazio">Ninguém com esse nome.</p>
        }
      }
    </div>
    @if (multipla() && selecionados().length) {
      <div class="pl-rodape">
        <span class="pl-qtd"><b class="num">{{ selecionados().length }}</b> {{ selecionados().length === 1 ? 'marcado' : 'marcados' }}</span>
        <button type="button" class="pl-limpar" (click)="limpar.emit()"><of-icone nome="x" /> Desmarcar todos</button>
      </div>
    }
  `,
  styles: `
    :host { min-width: 0; min-height: 0; display: flex; flex-direction: column; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); box-shadow: var(--sombra); overflow: hidden; }
    .pl-topo { display: flex; flex-direction: column; gap: 10px; padding: 14px 14px 10px; }
    .pl-titulo { align-self: flex-start; margin-left: 4px; padding-bottom: 5px; border-bottom: 2px solid var(--acao); color: var(--tinta-2); font-size: 11.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
    .pl-busca { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 14px; border: 1px solid var(--borda-forte); border-radius: 999px; background: var(--campo-fundo); color: var(--tinta-2); transition: border-color var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva); }
    .pl-busca:focus-within { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .pl-busca input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--tinta); font: inherit; font-size: 13.5px; }
    .pl-lista { flex: 1; min-height: 0; overflow-y: auto; padding: 0 8px 8px; scrollbar-width: thin; }
    .pl-todos { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 34px; margin-bottom: 4px; padding: 4px 10px; border: 0; border-bottom: 1px solid var(--borda); background: transparent; color: var(--tinta-2); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .pl-todos:hover { color: var(--acao); }
    .pl-pessoa { width: 100%; display: grid; grid-template-columns: 30px minmax(0, 1fr) auto; gap: 11px; align-items: center; min-height: 48px; margin: 2px 0; padding: 5px 10px; border: 0; border-radius: 12px; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: background var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva); }
    .pl-multi { grid-template-columns: 16px 30px minmax(0, 1fr) auto; }
    .pl-pessoa:hover { background: var(--hover); }
    .pl-ativa, .pl-ativa:hover { background: var(--ciano-fundo); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--acao) 40%, transparent); }
    .pl-av { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 50%; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 10.5px; font-weight: 700; }
    .pl-ativa .pl-av { background: var(--primario); color: var(--primario-texto); }
    .pl-txt { min-width: 0; }
    .pl-txt b { display: block; font-size: 13.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pl-txt small { display: block; font-size: 12px; color: var(--tinta-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pl-pend { width: 8px; height: 8px; border-radius: 50%; background: var(--acao); }
    .pl-cx { width: 16px; height: 16px; flex: none; display: inline-grid; place-items: center; border: 1.5px solid var(--borda-forte); border-radius: 5px; background: var(--superficie-solida); transition: background var(--t-2) var(--curva), border-color var(--t-2) var(--curva); }
    .pl-on { border-color: var(--primario); background: var(--primario); }
    .pl-on::after { content: ''; width: 8px; height: 4px; margin-top: -2px; border: solid var(--primario-texto); border-width: 0 0 2px 2px; rotate: -45deg; }
    .pl-mix { border-color: var(--primario); }
    .pl-mix::after { content: ''; width: 8px; height: 2px; border-radius: 1px; background: var(--primario); }
    .pl-vazio { margin: 0; padding: 14px; font-size: 13.5px; color: var(--tinta-2); text-align: center; }
    .pl-rodape { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 46px; padding: 0 14px; border-top: 1px solid var(--borda); }
    .pl-qtd { display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 600; color: var(--tinta-2); }
    .pl-qtd b { min-width: 22px; height: 22px; display: inline-grid; place-items: center; padding: 0 7px; border-radius: 999px; background: var(--primario); color: var(--primario-texto); font-size: 11.5px; }
    .pl-limpar { flex: none; white-space: nowrap; display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 12px 0 9px; border: 1px solid var(--borda-forte); border-radius: 999px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: border-color var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .pl-limpar:hover { border-color: var(--acao); color: var(--acao); }
  `,
})
export class PrmLista {
  readonly titulo = input.required<string>();
  readonly usuarios = input<PessoaOpcao[]>([]);
  readonly selecionados = input<number[]>([]);
  readonly multipla = input(false);
  readonly mostrarTodos = input(false);
  readonly excluir = input<number | null>(null);
  readonly corpo = input(false);
  readonly pendente = input<((id: number) => boolean) | null>(null);
  readonly alternar = output<number>();
  readonly todos = output<number[]>();
  readonly limpar = output<void>();
  protected readonly iniciais = iniciais;
  protected readonly busca = signal('');
  protected readonly visiveis = computed(() => {
    const b = this.busca().trim();
    return this.usuarios().filter(u => u.id !== this.excluir() && (!b || contem(`${u.nome} ${u.login}`, b)));
  });
  protected readonly quantosMarcados = computed(() => this.visiveis().filter(u => this.selecionados().includes(u.id)).length);
}
