import { DatePipe } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';
import { SolicitacaoResumo } from '../../core/modelos';
import { Icone } from '../../shared/icone';
import { numeroSc } from '../../shared/situacoes';
import { alertaCard, idade, prazoDe, valorTexto } from './apresentacao';
import { AbaDetalhe } from './detalhe-solicitacao';

export interface ColunaQuadro {
  id: string;
  rotulo: string;
  cor: string;
  itens: SolicitacaoResumo[];
}

const POR_COLUNA = 20;

@Component({
  selector: 'of-quadro-solicitacoes',
  imports: [DatePipe, Icone],
  template: `
    <div class="qdr" role="list" aria-label="Solicitações por etapa">
      @for (c of colunas(); track c.id) {
        <section class="qdr-col" role="listitem" [attr.aria-label]="c.rotulo" [style.--etapa]="'var(' + c.cor + ')'">
          <header class="qdr-topo">
            <span class="qdr-nome">{{ c.rotulo }}</span>
            <span class="qdr-n num" [class.qdr-n-cheia]="c.itens.length > 0">{{ c.itens.length }}</span>
          </header>
          <div class="qdr-corpo">
            @for (s of c.itens.slice(0, limite(c.id)); track s.id) {
              @let alerta = alertaCard(s);
              <article class="qdr-card" role="button" tabindex="0" [attr.aria-label]="numeroSc(s.numero) + ' · ' + s.titulo"
                (click)="abrir.emit({ id: s.id, aba: 'resumo' })" (keydown.enter)="abrir.emit({ id: s.id, aba: 'resumo' })">
                @if (alerta) {
                  <div class="qdr-aviso" [class]="'qdr-aviso qdr-aviso-' + alerta.tom"><of-icone [nome]="alerta.icone" /> {{ alerta.texto }}</div>
                }
                <div class="qdr-card-topo">
                  <span class="qdr-numero mono">{{ numeroSc(s.numero) }}</span>
                  @if ((naoLidas().get(s.id) ?? 0) > 0) {
                    <button type="button" class="qdr-chat qdr-chat-novas" [attr.aria-label]="naoLidas().get(s.id) + ' mensagens novas na conversa'"
                      (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'conversa' })"><of-icone nome="conversa" /> {{ naoLidas().get(s.id) }}</button>
                  } @else {
                    <button type="button" class="qdr-chat" aria-label="Abrir a conversa" data-dica="Conversa&#10;Fale com o comprador e os aprovadores"
                      (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'conversa' })"><of-icone nome="conversa" /></button>
                  }
                </div>
                <strong class="qdr-titulo">{{ s.titulo }}</strong>
                <dl class="qdr-linhas">
                  <div><dt>Valor</dt><dd class="num">{{ valorTexto(s) }}</dd></div>
                  <div><dt>Necessário até</dt><dd class="num" [attr.data-dica-data]="s.dataNecessidade"
                    [attr.data-dica]="'Necessário até ' + (s.dataNecessidade | date: 'dd/MM/yyyy') + (prazoDe(s) ? '\\n' + prazoDe(s)!.texto : '')">{{ s.dataNecessidade | date: 'dd/MM' }}</dd></div>
                  <div><dt>Comprador</dt><dd>{{ s.comprador || 'Na fila' }}</dd></div>
                </dl>
                <footer class="qdr-rodape">
                  <span><of-icone nome="relogio" /> {{ idade(s) }}</span>
                  @if (s.prioridade === 'URGENTE' || s.prioridade === 'ALTA') {
                    <span class="qdr-prioridade" [class.qdr-urgente]="s.prioridade === 'URGENTE'">{{ s.prioridade === 'URGENTE' ? 'Urgente' : 'Alta' }}</span>
                  }
                </footer>
              </article>
            } @empty {
              <p class="qdr-vazia">Nada nesta etapa</p>
            }
            @if (c.itens.length > limite(c.id)) {
              <button type="button" class="qdr-mais" (click)="mostrarMais(c.id)">Mostrar mais {{ proximos(c) }} de {{ c.itens.length - limite(c.id) }}</button>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    :host { flex: 1; min-height: 0; display: flex; border-top: 1px solid var(--borda); }
    .qdr { flex: 1; min-width: 0; display: flex; gap: 12px; padding: 14px 16px; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; }
    .qdr-col { flex: 1 0 236px; max-width: 340px; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
    .qdr-topo { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 11px; border: 1px solid var(--borda); border-radius: 10px; background: var(--superficie-solida); box-shadow: inset 0 3px 0 var(--etapa); }
    .qdr-nome { font-size: 13px; font-weight: 650; }
    .qdr-n { min-width: 24px; padding: 1px 7px; border-radius: 999px; background: var(--neutro-fundo); font-size: 11.5px; text-align: center; color: var(--tinta-2); }
    .qdr-n-cheia { background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .qdr-corpo { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 2px 3px 6px; overflow-y: auto; scrollbar-width: thin; }
    .qdr-card { flex: none; display: flex; flex-direction: column; padding: 9px 10px; border: 1px solid var(--borda); border-radius: 10px; background: var(--superficie-solida); box-shadow: 0 1px 2px rgba(0, 0, 0, .04), 0 5px 14px -10px rgba(0, 0, 0, .25); cursor: pointer; outline: none; animation: qdr-entrar .18s ease-out backwards; transition: border-color .15s ease, box-shadow .15s ease; }
    .qdr-card:hover, .qdr-card:focus-visible { border-color: var(--borda-forte); box-shadow: 0 6px 16px -10px rgba(0, 0, 0, .35); }
    .qdr-card:focus-visible { outline: 2px solid color-mix(in srgb, var(--acao) 45%, transparent); outline-offset: 2px; }
    .qdr-aviso { display: flex; align-items: center; gap: 6px; margin: -9px -10px 8px; padding: 6px 10px; border-radius: 9px 9px 0 0; font-size: 12px; font-weight: 650; }
    .qdr-aviso-erro { background: var(--erro-fundo); color: var(--erro); }
    .qdr-aviso-atencao { background: var(--atencao-fundo); color: var(--atencao); }
    .qdr-aviso-acao { background: var(--ciano-fundo); color: var(--acao); }
    .qdr-card-topo { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 24px; }
    .qdr-numero { font-size: 12px; font-weight: 700; color: var(--tinta-2); }
    .qdr-chat { height: 24px; min-width: 24px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 0 6px; border: 0; border-radius: 6px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; opacity: 0; transition: opacity .18s ease, background .18s ease, color .18s ease; }
    .qdr-card:hover .qdr-chat, .qdr-card:focus-within .qdr-chat, .qdr-chat-novas { opacity: 1; }
    .qdr-chat:hover { background: var(--ciano-fundo); color: var(--acao); }
    .qdr-chat-novas { background: var(--primario); color: var(--primario-texto); }
    .qdr-chat-novas:hover { background: var(--primario-hover); color: var(--primario-texto); }
    .qdr-titulo { margin: 4px 0 8px; font-size: 13px; font-weight: 650; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .qdr-linhas { display: flex; flex-direction: column; gap: 3px; margin: 0; }
    .qdr-linhas div { display: flex; justify-content: space-between; gap: 10px; }
    .qdr-linhas dt { font-size: 11px; font-weight: 500; color: var(--tinta-2); }
    .qdr-linhas dd { margin: 0; font-size: 12.5px; font-weight: 600; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .qdr-rodape { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 9px; padding-top: 8px; border-top: 1px solid var(--borda); font-size: 11px; color: var(--tinta-2); white-space: nowrap; }
    .qdr-rodape span:first-child { display: inline-flex; align-items: center; gap: 5px; overflow: hidden; text-overflow: ellipsis; }
    .qdr-prioridade { padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; background: var(--atencao-fundo); color: var(--atencao); }
    .qdr-urgente { background: var(--erro-fundo); color: var(--erro); }
    .qdr-vazia { padding: 22px 8px; border: 1.5px dashed var(--borda-forte); border-radius: 10px; text-align: center; font-size: 12.5px; color: var(--tinta-2); }
    .qdr-mais { flex: none; height: 30px; border: 1.5px dashed var(--borda-forte); border-radius: 8px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 12px; cursor: pointer; transition: border-color .18s ease, color .18s ease; }
    .qdr-mais:hover { border-color: var(--acao); color: var(--acao); }
    @keyframes qdr-entrar { from { opacity: 0; transform: translateY(4px); } }
    @media (max-width: 700px) { .qdr { scroll-snap-type: x mandatory; } .qdr-col { flex-basis: 82%; scroll-snap-align: start; } .qdr-chat { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .qdr-card { animation: none; } }
  `,
})
export class QuadroSolicitacoes {
  readonly colunas = input.required<ColunaQuadro[]>();
  readonly naoLidas = input.required<Map<number, number>>();
  readonly abrir = output<{ id: number; aba: AbaDetalhe }>();
  protected readonly numeroSc = numeroSc;
  protected readonly alertaCard = alertaCard;
  protected readonly valorTexto = valorTexto;
  protected readonly idade = idade;
  protected readonly prazoDe = prazoDe;
  private readonly limites = signal<Record<string, number>>({});

  protected limite(coluna: string): number {
    return this.limites()[coluna] ?? POR_COLUNA;
  }

  protected proximos(c: ColunaQuadro): number {
    return Math.min(POR_COLUNA, c.itens.length - this.limite(c.id));
  }

  protected mostrarMais(coluna: string): void {
    this.limites.update(l => ({ ...l, [coluna]: this.limite(coluna) + POR_COLUNA }));
  }
}
