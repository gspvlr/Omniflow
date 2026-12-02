import { Component, computed, input, model, signal } from '@angular/core';
import { Icone } from '../../shared/icone';

@Component({
  selector: 'of-prm-filiais',
  imports: [Icone],
  template: `
    <button type="button" class="pf-bt" [class.pf-filtro]="!todas()" [attr.aria-expanded]="aberto()" (click)="aberto.set(!aberto())">
      <of-icone nome="predio" /> Filiais: <b>{{ rotulo() }}</b> <of-icone class="pf-seta" nome="direita" />
    </button>
    @if (aberto()) {
      <span class="pf-veu" (click)="aberto.set(false)" aria-hidden="true"></span>
      <div class="pf-pop pop-entrar" role="listbox" aria-label="Filiais" aria-multiselectable="true">
        <button type="button" role="option" class="pf-it pf-todas" [attr.aria-selected]="todas()" (click)="selecionadas.set(todas() ? [] : filiais().map(f => f.id))">
          <span class="pf-cx" [class.pf-on]="todas()" [class.pf-mix]="!todas() && selecionadas().length > 0"></span>Todas as filiais
        </button>
        @for (f of filiais(); track f.id) {
          @let on = selecionadas().includes(f.id);
          <button type="button" role="option" class="pf-it" [attr.aria-selected]="on" (click)="alternar(f.id)">
            <span class="pf-cx" [class.pf-on]="on"></span>{{ f.nome }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: inline-flex; }
    .pf-bt { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 12px; border: 1px solid var(--borda-forte); border-radius: 999px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; transition: border-color var(--t-2) var(--curva), background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .pf-bt b { color: var(--tinta); font-weight: 650; }
    .pf-bt:hover { border-color: var(--tinta-2); }
    .pf-filtro { border-color: var(--acao); background: var(--ciano-fundo); color: var(--acao); }
    .pf-seta { font-size: 11px; rotate: 90deg; }
    .pf-veu { position: fixed; inset: 0; z-index: 20; }
    .pf-pop { position: absolute; top: calc(100% + 6px); left: 0; z-index: 21; width: 260px; max-height: 340px; overflow-y: auto; padding: 6px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); }
    .pf-it { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 34px; padding: 0 8px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; font-size: 13.5px; text-align: left; cursor: pointer; }
    .pf-it:hover { background: var(--hover); }
    .pf-todas { margin-bottom: 3px; border-bottom: 1px solid var(--borda); border-radius: 8px 8px 0 0; font-weight: 600; }
    .pf-cx { width: 16px; height: 16px; flex: none; display: inline-grid; place-items: center; border: 1.5px solid var(--borda-forte); border-radius: 5px; }
    .pf-on { border-color: var(--primario); background: var(--primario); }
    .pf-on::after { content: ''; width: 8px; height: 4px; margin-top: -2px; border: solid var(--primario-texto); border-width: 0 0 2px 2px; rotate: -45deg; }
    .pf-mix { border-color: var(--primario); }
    .pf-mix::after { content: ''; width: 8px; height: 2px; background: var(--primario); }
  `,
})
export class PrmFiliais {
  readonly filiais = input.required<{ id: number; nome: string }[]>();
  readonly selecionadas = model<number[]>([]);
  protected readonly aberto = signal(false);
  protected readonly todas = computed(() => this.selecionadas().length === this.filiais().length);
  protected readonly rotulo = computed(() => {
    const n = this.selecionadas().length;
    return this.todas() ? 'Todas' : n === 0 ? 'Nenhuma' : n === 1 ? this.filiais().find(f => f.id === this.selecionadas()[0])?.nome ?? '1' : `${n} filiais`;
  });

  protected alternar(id: number): void {
    this.selecionadas.update(l => (l.includes(id) ? l.filter(i => i !== id) : [...l, id]));
  }
}
