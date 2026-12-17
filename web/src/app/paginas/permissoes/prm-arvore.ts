import { Component, input, output } from '@angular/core';
import { contem } from '../../shared/filtros/filtros';
import { Icone } from '../../shared/icone';

export type EstadoCaixa = 'on' | 'mix' | null;

export interface GrupoArvore {
  id: string;
  nome: string;
  itens: { id: number; nome: string; detalhe?: string | null; codigo?: string | null }[];
}

@Component({
  selector: 'of-prm-arvore',
  imports: [Icone],
  template: `
    @for (g of grupos(); track g.id) {
      @let itens = visiveis(g);
      @if (itens.length) {
        @let aberto = abertos().has(g.id) || !!busca().trim();
        @let eg = estadoGrupo(itens);
        <div class="pa-grupo" [class.pa-aberto]="aberto" role="button" tabindex="0" [attr.aria-expanded]="aberto" (click)="alternarGrupo.emit(g.id)" (keydown.enter)="alternarGrupo.emit(g.id)">
          <of-icone class="pa-seta" nome="direita" />
          <span class="pa-caixa-bt" role="checkbox" [attr.aria-checked]="eg === 'on' ? 'true' : eg === 'mix' ? 'mixed' : 'false'" [attr.aria-label]="g.nome"
            (click)="$event.stopPropagation(); grupo.emit({ ids: itens.map(i => i.id), marcar: eg !== 'on' })">
            <span class="pa-cx" [class.pa-on]="eg === 'on'" [class.pa-mix]="eg === 'mix'"></span>
          </span>
          <span class="pa-gi"><of-icone nome="camadas" /></span>
          <b>{{ g.nome }}</b>
          <small class="num">{{ itens.length }}</small>
        </div>
        @if (aberto) {
          @for (i of itens; track i.id) {
            @let e = estado()(i.id);
            <div class="pa-item" [class.pa-cod]="!!i.codigo" [class.pa-mudou]="alterado()?.(i.id)" [class.pa-foco]="comFoco() && foco() === i.id"
              role="button" tabindex="0" (click)="comFoco() ? focar.emit(i.id) : item.emit({ id: i.id, marcar: e !== 'on' })" (keydown.enter)="comFoco() ? focar.emit(i.id) : item.emit({ id: i.id, marcar: e !== 'on' })">
              <span class="pa-caixa-bt" role="checkbox" [attr.aria-checked]="e === 'on' ? 'true' : e === 'mix' ? 'mixed' : 'false'" [attr.aria-label]="i.nome"
                (click)="$event.stopPropagation(); item.emit({ id: i.id, marcar: e !== 'on' })">
                <span class="pa-cx" [class.pa-on]="e === 'on'" [class.pa-mix]="e === 'mix'"></span>
              </span>
              @if (i.codigo) { <span class="pa-codigo num">{{ i.codigo }}</span> }
              <span class="pa-nome">{{ i.nome }}@if (i.detalhe) { <small>{{ i.detalhe }}</small> }</span>
            </div>
          }
        }
      }
    }
  `,
  styles: `
    :host { display: block; }
    .pa-grupo { display: flex; align-items: center; gap: 10px; min-height: 42px; margin: 4px 0 2px; padding: 0 12px; border-radius: 12px; background: var(--neutro-fundo); color: var(--tinta); cursor: pointer; outline: none; transition: background var(--t-2) var(--curva); }
    .pa-grupo:hover, .pa-grupo:focus-visible { background: color-mix(in srgb, var(--acao) 8%, var(--neutro-fundo)); }
    .pa-seta { font-size: 12px; color: var(--tinta-2); transition: rotate var(--t-3) var(--curva); }
    .pa-aberto .pa-seta { rotate: 90deg; }
    .pa-gi { width: 26px; height: 26px; display: grid; place-items: center; border-radius: 8px; background: var(--superficie-solida); color: var(--tinta-2); font-size: 13px; }
    .pa-aberto .pa-gi { background: var(--ciano-fundo); color: var(--acao); }
    .pa-grupo b { font-size: 14px; font-weight: 650; }
    .pa-grupo small { margin-left: auto; padding: 0 8px; border-radius: 999px; background: var(--superficie-solida); font-size: 11.5px; font-weight: 600; color: var(--tinta-2); }
    .pa-item { position: relative; display: grid; grid-template-columns: 16px minmax(0, 1fr); gap: 14px; align-items: center; min-height: 36px; margin: 1px 0; padding: 2px 12px 2px 58px; border-radius: 10px; cursor: pointer; outline: none; transition: background var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva); }
    .pa-cod { grid-template-columns: 16px 34px minmax(0, 1fr); }
    .pa-item::before { content: ''; position: absolute; left: 43px; top: 0; bottom: 0; width: 1px; background: var(--borda-forte); }
    .pa-item::after { content: ''; position: absolute; left: 43px; top: 50%; width: 11px; height: 1px; background: var(--borda-forte); }
    .pa-item:hover, .pa-item:focus-visible { background: color-mix(in srgb, var(--acao) 6%, var(--superficie-solida)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--acao) 22%, transparent); }
    .pa-mudou { background: color-mix(in srgb, var(--acao) 8%, transparent); }
    .pa-mudou .pa-nome { color: var(--acao); font-weight: 600; }
    .pa-foco, .pa-foco:hover { background: var(--ciano-fundo); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--acao) 45%, transparent); }
    .pa-nome { font-size: 13.5px; color: var(--tinta); }
    .pa-nome small { margin-left: 8px; font-size: 12px; color: var(--tinta-2); }
    .pa-codigo { min-width: 28px; height: 20px; display: inline-grid; place-items: center; padding: 0 6px; border-radius: 999px; background: var(--neutro-fundo); font-size: 11px; font-weight: 600; color: var(--tinta-2); }
    .pa-caixa-bt { display: inline-grid; place-items: center; margin: -8px; padding: 8px; border-radius: 8px; cursor: pointer; }
    .pa-caixa-bt:hover .pa-cx { border-color: var(--acao); }
    .pa-cx { width: 16px; height: 16px; display: inline-grid; place-items: center; border: 1.5px solid var(--borda-forte); border-radius: 5px; background: var(--superficie-solida); transition: background var(--t-2) var(--curva), border-color var(--t-2) var(--curva); }
    .pa-on { border-color: var(--primario); background: var(--primario); }
    .pa-on::after { content: ''; width: 8px; height: 4px; margin-top: -2px; border: solid var(--primario-texto); border-width: 0 0 2px 2px; rotate: -45deg; }
    .pa-mix { border-color: var(--primario); }
    .pa-mix::after { content: ''; width: 8px; height: 2px; border-radius: 1px; background: var(--primario); }
    @media (max-width: 600px) {
      .pa-grupo { padding: 0 10px; gap: 8px; }
      .pa-item { padding: 4px 8px 4px 28px; gap: 8px; min-height: 40px; }
      .pa-item::before { left: 14px; }
      .pa-item::after { left: 14px; width: 9px; }
      .pa-nome small { display: block; margin: 2px 0 0; }
    }
  `,
})
export class PrmArvore {
  readonly grupos = input.required<GrupoArvore[]>();
  readonly estado = input.required<(id: number) => EstadoCaixa>();
  readonly alterado = input<((id: number) => boolean) | null>(null);
  readonly abertos = input<Set<string>>(new Set());
  readonly busca = input('');
  readonly comFoco = input(false);
  readonly foco = input<number | null>(null);
  readonly item = output<{ id: number; marcar: boolean }>();
  readonly grupo = output<{ ids: number[]; marcar: boolean }>();
  readonly alternarGrupo = output<string>();
  readonly focar = output<number>();

  protected visiveis(g: GrupoArvore): GrupoArvore['itens'] {
    const b = this.busca().trim();
    return !b || contem(g.nome, b) ? g.itens : g.itens.filter(i => contem(`${i.nome} ${i.detalhe ?? ''} ${i.codigo ?? ''}`, b));
  }

  protected estadoGrupo(itens: GrupoArvore['itens']): EstadoCaixa {
    const estados = itens.map(i => this.estado()(i.id));
    return estados.every(e => e === 'on') ? 'on' : estados.some(e => e) ? 'mix' : null;
  }
}
