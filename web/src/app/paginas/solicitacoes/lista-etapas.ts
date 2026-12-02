import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { SolicitacaoResumo } from '../../core/modelos';
import { formatarMoeda, iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { numeroSc } from '../../shared/situacoes';
import { diasNaEtapa, prazoDe, prioridades, textoDias, valorTexto } from './apresentacao';
import { AbaDetalhe } from './detalhe-solicitacao';
import { ColunaQuadro } from './quadro-solicitacoes';

function lerFechadas(chave: string, padrao: string[]): string[] {
  try {
    const valor = localStorage.getItem(chave);
    return valor === null ? padrao : (JSON.parse(valor) as string[]);
  } catch {
    return padrao;
  }
}

@Component({
  selector: 'of-lista-etapas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Icone],
  template: `
    @for (c of colunas(); track c.id) {
      @let aberta = !fechadas().includes(c.id);
      <section class="let-grupo" [style.--etapa]="'var(' + c.cor + ')'">
        <button type="button" class="let-cab" [attr.aria-expanded]="aberta" (click)="alternar(c.id)">
          <span class="let-seta" [class.let-seta-aberta]="aberta"><of-icone nome="direita" /></span>
          <span class="let-ponto" aria-hidden="true"></span>
          <strong>{{ c.rotulo }}</strong>
          <span class="let-n num">{{ c.itens.length }}</span>
          <span class="let-total num">{{ total(c) }}</span>
        </button>
        @if (aberta) {
          @if (c.itens.length === 0) {
            <p class="let-vazia">Nada nesta etapa</p>
          } @else {
            <table class="let-tabela">
              <thead>
                <tr>
                  <th class="let-c-num">Número</th>
                  <th>Solicitação</th>
                  <th class="let-c-dir">Valor</th>
                  <th class="let-c-data">Necessidade</th>
                  <th class="let-opcional">Responsável</th>
                  <th class="let-opcional let-c-tempo">Na etapa</th>
                </tr>
              </thead>
              <tbody>
                @for (s of c.itens; track s.id) {
                  <tr tabindex="0" (click)="abrir.emit({ id: s.id, aba: 'resumo' })" (keydown.enter)="abrir.emit({ id: s.id, aba: 'resumo' })">
                    <td class="codigo let-c-num">{{ numeroSc(s.numero) }}<small class="num">{{ s.dataCriacao | date: 'dd/MM/yyyy' }}</small></td>
                    <td>
                      <span class="let-titulo">{{ s.titulo }}
                        @if (s.prioridade === 'URGENTE' || s.prioridade === 'ALTA') {
                          <span class="let-prioridade" [class.let-urgente]="s.prioridade === 'URGENTE'">{{ prioridades[s.prioridade] }}</span>
                        }
                        @if (conversa() && (naoLidas().get(s.id) ?? 0) > 0) {
                          <button type="button" class="let-chat" [attr.aria-label]="naoLidas().get(s.id) + ' mensagens novas na conversa'"
                            (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'conversa' })"><of-icone nome="conversa" /> {{ naoLidas().get(s.id) }}</button>
                        }
                      </span>
                      <small>{{ s.departamento }} · {{ s.solicitante }} · {{ s.quantidadeItens }} {{ s.quantidadeItens === 1 ? 'item' : 'itens' }}</small>
                    </td>
                    <td class="let-c-dir num let-valor">{{ valorTexto(s) }}</td>
                    <td class="num let-c-data">
                      {{ s.dataNecessidade | date: 'dd/MM/yyyy' }}
                      @if (prazoDe(s); as p) { <small [class.let-atrasada]="p.atrasada" [class.let-vence]="!p.atrasada">{{ p.texto }}</small> }
                    </td>
                    <td class="let-opcional">
                      @if (s.comprador) { <span class="let-pessoa"><span class="let-avatar">{{ iniciais(s.comprador) }}</span>{{ s.comprador }}</span> } @else { <span class="let-sem">Na fila de compras</span> }
                    </td>
                    <td class="let-opcional let-c-tempo num">{{ c.final ? ((s.dataConclusao ?? s.dataEtapa) | date: 'dd/MM/yyyy') : textoDias(diasNaEtapa(s)) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        }
      </section>
    }
  `,
  styles: `
    :host { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; padding: 12px 14px 16px; overflow-y: auto; border-top: 1px solid var(--borda); scrollbar-width: thin; }
    .let-grupo { flex: none; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-solida); overflow: hidden; }
    .let-cab { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 0; background: color-mix(in srgb, var(--etapa) 7%, var(--superficie-solida)); color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .let-cab:hover { background: color-mix(in srgb, var(--etapa) 13%, var(--superficie-solida)); }
    .let-seta { display: grid; place-items: center; width: 22px; height: 22px; color: var(--tinta-2); font-size: 12px; transition: rotate var(--t-3) var(--curva); }
    .let-seta-aberta { rotate: 90deg; }
    .let-ponto { width: 9px; height: 9px; flex: none; border-radius: 50%; background: var(--etapa); }
    .let-cab strong { font-size: 14.5px; font-weight: 650; }
    .let-n { min-width: 24px; padding: 1px 8px; border-radius: 999px; background: color-mix(in srgb, var(--etapa) 22%, var(--superficie-solida)); font-size: 13px; font-weight: 700; text-align: center; }
    .let-total { margin-left: auto; font-size: 13.5px; color: var(--tinta-2); }
    .let-vazia { margin: 0; padding: 14px 18px; font-size: 13.5px; color: var(--tinta-2); border-top: 1px solid var(--borda); }
    .let-tabela { width: 100%; border-collapse: collapse; }
    .let-tabela th { text-align: left; font-size: 12px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--acao); padding: 8px 14px; border-top: 1px solid var(--borda); border-bottom: 1px solid var(--borda); white-space: nowrap; }
    .let-tabela td { padding: 9px 14px; border-bottom: 1px solid var(--borda); vertical-align: middle; font-size: 14.5px; }
    .let-tabela tbody tr { cursor: pointer; transition: background var(--t-2) var(--curva); outline: none; }
    .let-tabela tbody tr:hover, .let-tabela tbody tr:focus-visible { background: var(--hover); }
    .let-tabela tbody tr:last-child td { border-bottom: 0; }
    .let-tabela td small { display: block; font-size: 12.5px; color: var(--tinta-2); }
    .let-c-num { width: 1%; white-space: nowrap; font-size: 13px; font-weight: 700; }
    .let-c-dir { text-align: right !important; white-space: nowrap; }
    .let-c-data, .let-c-tempo { white-space: nowrap; }
    .let-titulo { display: flex; align-items: center; gap: 8px; font-weight: 600; }
    .let-valor { font-weight: 650; }
    .let-prioridade { padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; background: var(--atencao-fundo); color: var(--atencao); }
    .let-urgente { background: var(--erro-fundo); color: var(--erro); }
    .let-chat { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 6px; border: 0; border-radius: 6px; background: var(--primario); color: var(--primario-texto); font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; }
    .let-atrasada { color: var(--erro) !important; font-weight: 600; }
    .let-vence { color: var(--atencao) !important; font-weight: 600; }
    .let-pessoa { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
    .let-avatar { width: 22px; height: 22px; display: grid; place-items: center; border-radius: 50%; background: var(--ciano-fundo); color: var(--acao); font-size: 10.5px; font-weight: 700; }
    .let-sem { color: var(--tinta-2); }
    @media (max-width: 800px) { .let-opcional { display: none; } }
    @media (max-width: 560px) { .let-c-data { display: none; } .let-total { display: none; } }
  `,
})
export class ListaEtapas {
  readonly colunas = input.required<ColunaQuadro[]>();
  readonly chave = input('omniflow.lista');
  readonly naoLidas = input<Map<number, number>>(new Map());
  readonly conversa = input(true);
  readonly abrir = output<{ id: number; aba: AbaDetalhe }>();
  protected readonly numeroSc = numeroSc;
  protected readonly valorTexto = valorTexto;
  protected readonly prazoDe = prazoDe;
  protected readonly diasNaEtapa = diasNaEtapa;
  protected readonly textoDias = textoDias;
  protected readonly iniciais = iniciais;
  protected readonly prioridades = prioridades;
  private readonly salvas = signal<string[] | null>(null);
  protected readonly fechadas = computed(() => this.salvas() ?? lerFechadas(this.chave(), this.colunas().filter(c => c.final).map(c => c.id)));

  protected total(c: ColunaQuadro): string {
    return formatarMoeda(c.itens.reduce((soma, s) => soma + (s.valorEscolhido ?? 0), 0));
  }

  protected alternar(id: string): void {
    const atual = this.fechadas();
    const novas = atual.includes(id) ? atual.filter(f => f !== id) : [...atual, id];
    this.salvas.set(novas);
    try {
      localStorage.setItem(this.chave(), JSON.stringify(novas));
    } catch {}
  }
}
