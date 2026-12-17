import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { SolicitacaoResumo } from '../../core/modelos';
import { iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { numeroSc, SeloSituacao } from '../../shared/situacoes';
import { diasNaEtapa, prazoDe, prioridades, textoDias, valorTexto } from './apresentacao';
import { AbaDetalhe } from './detalhe-solicitacao';
import { ColunaQuadro } from './quadro-solicitacoes';

export interface DestaqueLista {
  rotulo: string;
  filtro: (s: SolicitacaoResumo) => boolean;
}

function lerAba(chave: string): string {
  try {
    return localStorage.getItem(chave) ?? '';
  } catch {
    return '';
  }
}

@Component({
  selector: 'of-lista-solicitacoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Icone, Abas, Paginacao, LinhasQueCabem, SeloSituacao],
  template: `
    <div class="lsl-visoes">
      <of-abas rotulo="Solicitações por etapa" [abas]="abas()" [ativa]="abaAtual()" (ativaChange)="trocarAba($event)" />
    </div>
    <ng-content />
    <div class="lsl-rolagem" (ofLinhasQueCabem)="linhasAuto.set($event)">
      @if (filtradas().length === 0) {
        <div class="lsl-vazio">
          <of-icone nome="caixa" />
          <h4>Nenhuma solicitação nesta visão</h4>
          <span>Troque a aba ou ajuste os filtros.</span>
        </div>
      } @else {
        <table class="lsl-tabela">
          <thead>
            <tr>
              <th class="lsl-c-num">Nº da SC</th>
              <th>Solicitação</th>
              <th class="lsl-c-sit">Situação</th>
              <th class="lsl-c-resp lsl-opcional">Responsável</th>
              <th class="lsl-c-data lsl-opcional">Necessidade</th>
              <th class="lsl-c-valor">Valor</th>
              @if (acao()) { <th class="lsl-c-acao"><span class="sr-only">Ação</span></th> }
            </tr>
          </thead>
          <tbody>
            @for (s of naPagina(); track s.id) {
              @let prazo = prazoDe(s);
              @let rotuloAcao = acao()?.(s) ?? '';
              <tr tabindex="0" (click)="abrir.emit({ id: s.id, aba: 'resumo' })" (keydown.enter)="abrir.emit({ id: s.id, aba: 'resumo' })">
                <td class="lsl-c-num">
                  <span class="codigo lsl-numero" [class.lsl-minha]="!!rotuloAcao">{{ numeroSc(s.numero) }}</span>
                  <small class="num">{{ s.dataCriacao | date: 'dd/MM/yyyy' }}</small>
                </td>
                <td class="lsl-c-titulo">
                  <span class="lsl-titulo">
                    <span class="lsl-elipse">{{ s.titulo }}</span>
                    @if (s.prioridade === 'URGENTE' || s.prioridade === 'ALTA') {
                      <span class="lsl-prioridade" [class.lsl-urgente]="s.prioridade === 'URGENTE'">{{ prioridades[s.prioridade] }}</span>
                    }
                    @if ((naoLidas().get(s.id) ?? 0) > 0) {
                      <button type="button" class="lsl-chat" [attr.aria-label]="naoLidas().get(s.id) + ' mensagens novas na conversa'"
                        (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'conversa' })"><of-icone nome="conversa" /> {{ naoLidas().get(s.id) }}</button>
                    }
                  </span>
                  <small class="lsl-elipse">{{ s.solicitante }} · {{ s.departamento }} · {{ s.filial }} · {{ s.quantidadeItens }} {{ s.quantidadeItens === 1 ? 'item' : 'itens' }}</small>
                </td>
                <td class="lsl-c-sit">
                  <of-selo-situacao [situacao]="s.situacao" [concluida]="!!s.dataConclusao" />
                  @if (prazo) {
                    <small class="num" [class.lsl-atrasada]="prazo.atrasada" [class.lsl-vence]="!prazo.atrasada">{{ prazo.texto }}</small>
                  } @else if (!s.dataConclusao && s.situacao !== 'K') {
                    <small class="num">{{ textoDias(diasNaEtapa(s)) }}</small>
                  }
                </td>
                <td class="lsl-c-resp lsl-opcional">
                  @if (s.comprador) {
                    <span class="lsl-pessoa"><span class="lsl-avatar" aria-hidden="true">{{ iniciais(s.comprador) }}</span>
                      <span class="lsl-pessoa-txt"><span class="lsl-elipse">{{ s.comprador }}</span><small>Comprador</small></span></span>
                  } @else {
                    <span class="lsl-sem">Na fila de compras</span>
                  }
                </td>
                <td class="lsl-c-data lsl-opcional num">{{ s.dataNecessidade ? (s.dataNecessidade | date: 'dd/MM/yyyy') : '—' }}</td>
                <td class="lsl-c-valor num">{{ valorTexto(s) }}</td>
                @if (acao()) {
                  <td class="lsl-c-acao">
                    @if (rotuloAcao) { <button type="button" class="btn lsl-agir" (click)="$event.stopPropagation(); agir.emit(s)">{{ rotuloAcao }}</button> }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      }
    </div>
    <of-paginacao [total]="filtradas().length" [(pagina)]="paginaAtual" [(porPagina)]="porPagina" [auto]="linhasAuto()" />
  `,
  styles: `
    :host { flex: 1; min-height: 0; display: flex; flex-direction: column; }
    .lsl-visoes { padding: 12px 16px 10px; }
    .lsl-rolagem { flex: 1; min-height: 0; overflow: auto; border-top: 1px solid var(--borda); }
    .lsl-vazio { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 56px 24px; color: var(--tinta-2); text-align: center; }
    .lsl-vazio of-icone { font-size: 26px; opacity: .6; }
    .lsl-vazio h4 { margin: 0; color: var(--tinta); font-size: 15px; font-weight: 600; }
    .lsl-tabela { width: 100%; table-layout: fixed; border-collapse: collapse; }
    .lsl-tabela th { position: sticky; top: 0; z-index: 1; padding: 10px 14px; border-bottom: 1px solid var(--borda); background: var(--superficie-solida); color: var(--tinta-2); font-size: 12.5px; font-weight: 600; text-align: left; white-space: nowrap; }
    .lsl-tabela td { padding: 9px 14px; border-bottom: 1px solid var(--borda); vertical-align: middle; font-size: 14px; }
    .lsl-tabela td small { display: block; margin-top: 2px; color: var(--tinta-2); font-size: 12.5px; }
    .lsl-tabela tbody tr { cursor: pointer; outline: none; transition: background var(--t-2) var(--curva); animation: lsl-entrar var(--t-3) var(--curva) backwards; }
    @keyframes lsl-entrar { from { opacity: 0; transform: translateY(4px); } }
    .lsl-tabela tbody tr:hover, .lsl-tabela tbody tr:focus-visible { background: var(--hover); }
    .lsl-c-num { width: 118px; }
    .lsl-c-sit { width: 168px; }
    .lsl-c-resp { width: 15%; }
    .lsl-c-data { width: 118px; }
    .lsl-c-valor { width: 124px; text-align: right !important; white-space: nowrap; font-weight: 600; }
    .lsl-c-acao { width: 92px; text-align: right !important; }
    .lsl-numero { color: var(--tinta-2); font-size: 13px; font-weight: 600; }
    .lsl-minha { color: var(--acao); }
    .lsl-c-titulo { overflow: hidden; }
    .lsl-titulo { display: flex; align-items: center; gap: 8px; min-width: 0; font-weight: 600; }
    .lsl-elipse { display: block; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .lsl-prioridade { flex: none; padding: 1px 7px; border-radius: 99px; background: var(--atencao-fundo); color: var(--atencao); font-size: 11.5px; font-weight: 600; }
    .lsl-urgente { background: var(--erro-fundo); color: var(--erro); }
    .lsl-chat { flex: none; display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px; border: 0; border-radius: 99px; background: var(--primario); color: var(--primario-texto); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
    .lsl-atrasada { color: var(--erro) !important; font-weight: 600; }
    .lsl-vence { color: var(--atencao) !important; font-weight: 600; }
    .lsl-pessoa { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .lsl-pessoa-txt { display: flex; flex-direction: column; min-width: 0; }
    .lsl-pessoa-txt small { margin-top: 0 !important; font-size: 11.5px !important; }
    .lsl-avatar { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--ciano-fundo); color: var(--acao); font-size: 11px; font-weight: 700; }
    .lsl-sem { color: var(--tinta-2); font-size: 13.5px; }
    .lsl-agir { height: 30px; padding: 0 12px; font-size: 13px; }
    @media (max-width: 1100px) { .lsl-opcional { display: none; } }
    @media (max-width: 720px) {
      .lsl-visoes { padding: 8px 10px; }
      .lsl-tabela, .lsl-tabela tbody { display: block; table-layout: auto; }
      .lsl-tabela thead { display: none; }
      .lsl-tabela tbody tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "num sit" "tit tit" "val acao"; gap: 6px 10px; padding: 12px; border-bottom: 1px solid var(--borda); }
      .lsl-tabela td { display: block; width: auto !important; padding: 0; border: 0; }
      .lsl-c-num { grid-area: num; display: flex !important; align-items: baseline; flex-wrap: wrap; gap: 6px; }
      .lsl-c-num small { margin-top: 0; }
      .lsl-c-sit { grid-area: sit; text-align: right; }
      .lsl-c-titulo { grid-area: tit; overflow: visible; }
      .lsl-titulo { flex-wrap: wrap; gap: 4px 6px; }
      .lsl-elipse { white-space: normal; overflow-wrap: anywhere; }
      .lsl-c-valor { grid-area: val; text-align: left !important; align-self: center; }
      .lsl-c-acao { grid-area: acao; align-self: center; }
      .lsl-agir { min-height: 36px; }
    }
  `,
})
export class ListaSolicitacoes {
  readonly colunas = input.required<ColunaQuadro[]>();
  readonly chave = input('omniflow.lista');
  readonly naoLidas = input<Map<number, number>>(new Map());
  readonly destaque = input<DestaqueLista | null>(null);
  readonly acao = input<((s: SolicitacaoResumo) => string) | null>(null);
  readonly abrir = output<{ id: number; aba: AbaDetalhe }>();
  readonly agir = output<SolicitacaoResumo>();
  protected readonly numeroSc = numeroSc;
  protected readonly valorTexto = valorTexto;
  protected readonly prazoDe = prazoDe;
  protected readonly diasNaEtapa = diasNaEtapa;
  protected readonly textoDias = textoDias;
  protected readonly iniciais = iniciais;
  protected readonly prioridades = prioridades;
  protected readonly paginaAtual = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  private readonly escolhida = signal<string | null>(null);

  private readonly andamento = computed(() => this.colunas().filter(c => !c.final).flatMap(c => c.itens));
  private readonly finais = computed(() => this.colunas().filter(c => c.final));
  protected readonly abas = computed<Aba[]>(() => {
    const d = this.destaque();
    return [
      ...(d ? [{ id: 'destaque', rotulo: d.rotulo, quantidade: this.andamento().filter(d.filtro).length, destaque: true }] : []),
      { id: 'andamento', rotulo: 'Em andamento', quantidade: this.andamento().length },
      ...this.finais().map(c => ({ id: c.id, rotulo: c.rotulo, quantidade: c.itens.length })),
      { id: 'todas', rotulo: 'Todas', quantidade: this.colunas().reduce((n, c) => n + c.itens.length, 0) },
    ];
  });
  protected readonly abaAtual = computed(() => {
    const ids = this.abas().map(a => a.id);
    const pedida = this.escolhida() ?? lerAba(this.chave());
    if (pedida && ids.includes(pedida) && (pedida !== 'destaque' || this.abas()[0].quantidade > 0)) return pedida;
    return this.abas()[0]?.id === 'destaque' && this.abas()[0].quantidade > 0 ? 'destaque' : 'andamento';
  });
  protected readonly filtradas = computed(() => {
    const aba = this.abaAtual();
    if (aba === 'andamento') return this.andamento();
    if (aba === 'destaque') return this.andamento().filter(this.destaque()!.filtro);
    if (aba === 'todas') return this.colunas().flatMap(c => c.itens);
    return this.colunas().find(c => c.id === aba)?.itens ?? [];
  });
  protected readonly naPagina = computed(() => pagina(this.filtradas(), this.paginaAtual(), tamanhoPagina(this.porPagina(), this.linhasAuto())));

  constructor() {
    effect(() => {
      this.colunas();
      this.paginaAtual.set(1);
    });
  }

  protected trocarAba(id: string): void {
    this.escolhida.set(id);
    this.paginaAtual.set(1);
    try {
      localStorage.setItem(this.chave(), id);
    } catch {}
  }
}
