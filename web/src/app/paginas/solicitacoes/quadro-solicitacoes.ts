import { DatePipe } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { SolicitacaoResumo } from '../../core/modelos';
import { formatarMoeda, iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { numeroSc } from '../../shared/situacoes';
import { alertaCard, diasNaEtapa, prazoDe, textoDias, valorTexto } from './apresentacao';
import { AbaDetalhe } from './detalhe-solicitacao';

export interface ColunaQuadro {
  id: string;
  rotulo: string;
  cor: string;
  final?: 'sucesso' | 'erro';
  itens: SolicitacaoResumo[];
}

const POR_COLUNA = 20;

function lerFechadas(chave: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(chave) ?? '[]') as string[];
  } catch {
    return [];
  }
}

@Component({
  selector: 'of-quadro-solicitacoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Icone],
  template: `
    @if (podeVoltar()) {
      <button type="button" class="qdr-seta qdr-seta-esq" aria-label="Ver etapas anteriores" (click)="rolar(-1)" (pointerenter)="deslizar(-1, $event)" (pointerleave)="parar()"><of-icone nome="esquerda" /></button>
    }
    @if (podeAvancar()) {
      <button type="button" class="qdr-seta qdr-seta-dir" aria-label="Ver próximas etapas" (click)="rolar(1)" (pointerenter)="deslizar(1, $event)" (pointerleave)="parar()"><of-icone nome="direita" /></button>
    }
    <div #trilho class="qdr" role="list" aria-label="Solicitações por etapa">
      @for (c of colunas(); track c.id) {
        @let fechada = fechadas().includes(c.id);
        @let estado = estadoDrop(c.id);
        <section class="qdr-col" role="listitem" [attr.aria-label]="c.rotulo" [style.--etapa]="'var(' + c.cor + ')'"
          [class.qdr-fechada]="fechada" [class.qdr-final]="!!c.final" [class.qdr-pode]="estado === 'pode'" [class.qdr-bloqueada]="estado === 'bloqueada'" [class.qdr-sobre]="sobre() === c.id && estado === 'pode'"
          (dragover)="sobreColuna($event, c.id)" (dragleave)="sobre.set(null)" (drop)="soltar($event, c.id)">
          @if (fechada) {
            <button type="button" class="qdr-faixa" [attr.aria-label]="'Abrir a etapa ' + c.rotulo" (click)="alternar(c.id)">
              <span class="qdr-n num" [class.qdr-n-cheia]="c.itens.length > 0">{{ c.itens.length }}</span>
              <span class="qdr-faixa-nome">{{ c.rotulo }}</span>
            </button>
          } @else {
            <header class="qdr-topo">
              @if (c.final) {
                <span class="qdr-final-icone" aria-hidden="true"><of-icone [nome]="c.final === 'sucesso' ? 'check' : 'x'" /></span>
              } @else {
                <button type="button" class="qdr-recolher" [attr.aria-label]="'Recolher a etapa ' + c.rotulo" data-dica="Recolher etapa" (click)="alternar(c.id)"><of-icone nome="esquerda" /></button>
              }
              <span class="qdr-topo-texto">
                <span class="qdr-nome">{{ c.rotulo }}</span>
                <small class="num">{{ total(c) }}{{ c.final ? ' · 30 dias' : '' }}</small>
              </span>
              <span class="qdr-n num" [class.qdr-n-cheia]="c.itens.length > 0">{{ c.itens.length }}</span>
            </header>
            <div class="qdr-corpo">
              @if (c.final && arrastado()) {
                <p class="qdr-solte" [class.qdr-solte-ok]="estado === 'pode'"><of-icone [nome]="c.final === 'sucesso' ? 'check' : 'x'" /> {{ estado === 'pode' ? 'Solte aqui para marcar como ' + (c.final === 'sucesso' ? 'concluída' : 'cancelada') : 'Não dá para mover para cá' }}</p>
              }
              @for (s of c.itens.slice(0, limite(c.id)); track s.id) {
                @let alerta = c.final ? null : alertaCard(s);
                <article class="qdr-card" role="button" tabindex="0" [attr.aria-label]="numeroSc(s.numero) + ' · ' + s.titulo" [class.qdr-arrastando]="arrastado()?.id === s.id"
                  [attr.draggable]="!!podeSoltar()" (dragstart)="iniciar($event, s)" (dragend)="terminar()"
                  (click)="abrir.emit({ id: s.id, aba: 'resumo' })" (keydown.enter)="abrir.emit({ id: s.id, aba: 'resumo' })">
                  @if (alerta) {
                    <div [class]="'qdr-aviso qdr-aviso-' + alerta.tom"><of-icone [nome]="alerta.icone" /> {{ alerta.texto }}</div>
                  }
                  <div class="qdr-card-topo">
                    <span class="qdr-numero codigo">{{ numeroSc(s.numero) }}</span>
                    @if (!c.final && (s.prioridade === 'URGENTE' || s.prioridade === 'ALTA')) {
                      <span class="qdr-prioridade" [class.qdr-urgente]="s.prioridade === 'URGENTE'">{{ s.prioridade === 'URGENTE' ? 'Urgente' : 'Alta' }}</span>
                    }
                    @if (c.final) {
                      <b class="qdr-valor-topo num">{{ valorTexto(s) }}</b>
                    } @else if (conversa() && (naoLidas().get(s.id) ?? 0) > 0) {
                      <button type="button" class="qdr-chat qdr-chat-novas" [attr.aria-label]="naoLidas().get(s.id) + ' mensagens novas na conversa'"
                        (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'conversa' })"><of-icone nome="conversa" /> {{ naoLidas().get(s.id) }}</button>
                    } @else if (conversa()) {
                      <button type="button" class="qdr-chat" aria-label="Abrir a conversa" data-dica="Conversa&#10;Fale com o comprador e os aprovadores"
                        (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'conversa' })"><of-icone nome="conversa" /></button>
                    }
                  </div>
                  <strong class="qdr-titulo">{{ s.titulo }}</strong>
                  <span class="qdr-sub">{{ s.departamento }} · {{ s.solicitante }}</span>
                  @if (c.final) {
                    <span class="qdr-rodape-final num">
                      <span>{{ (s.dataConclusao ?? s.dataEtapa) | date: 'dd/MM/yyyy' }}</span>
                      <span>{{ s.comprador ?? 'Sem comprador' }}</span>
                    </span>
                  } @else {
                    <dl class="qdr-dados">
                      <div><dt>Valor</dt><dd class="num qdr-valor">{{ valorTexto(s) }}</dd></div>
                      <div><dt>Necessidade</dt><dd class="num" [class.qdr-prazo-vencido]="prazoDe(s)?.atrasada">{{ s.dataNecessidade | date: 'dd/MM/yyyy' }}</dd></div>
                      <div class="qdr-dois"><dt>Responsável</dt><dd class="qdr-pessoa">
                        @if (s.comprador) { <span class="qdr-avatar">{{ iniciais(s.comprador) }}</span> {{ s.comprador }} } @else { <span class="qdr-sem">Na fila de compras</span> }
                      </dd></div>
                    </dl>
                    <span class="qdr-tempo num"><of-icone nome="relogio" /> {{ textoDias(diasNaEtapa(s)) }}</span>
                  }
                  @if (acao(); as rotulo) {
                    @if (!c.final && rotulo(s)) {
                      <button type="button" class="qdr-acao" (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'resumo' })">{{ rotulo(s) }} <of-icone nome="direita" /></button>
                    }
                  }
                </article>
              } @empty {
                @if (!(c.final && arrastado())) {
                  <p class="qdr-vazia"><of-icone nome="caixa" /> Nada nesta etapa</p>
                }
              }
              @if (c.itens.length > limite(c.id)) {
                <button type="button" class="qdr-mais" (click)="mostrarMais(c.id)">Mostrar mais {{ proximos(c) }} de {{ c.itens.length - limite(c.id) }}</button>
              }
            </div>
          }
        </section>
      }
    </div>
  `,
  styles: `
    :host { position: relative; flex: 1; min-height: 0; display: flex; border-top: 1px solid var(--borda); }
    .qdr { flex: 1; min-width: 0; display: flex; gap: 10px; padding: 14px 16px; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; }
    .qdr::-webkit-scrollbar { display: none; }
    .qdr-seta { position: absolute; z-index: 3; top: 50%; width: 40px; height: 40px; display: grid; place-items: center; border: 1px solid var(--borda-forte); border-radius: 50%; background: var(--superficie-elevada); color: var(--acao); font-size: 17px; box-shadow: var(--sombra-elevada); cursor: pointer; translate: 0 -50%; animation: qdr-seta var(--dur-pop) var(--curva) var(--atraso) backwards; transition: background var(--t-2) var(--curva), border-color var(--t-2) var(--curva), scale var(--t-2) var(--curva); }
    .qdr-seta:hover { border-color: var(--acao); background: var(--ciano-fundo); scale: 1.06; }
    .qdr-seta-esq { left: 8px; }
    .qdr-seta-dir { right: 8px; }
    .qdr-col { flex: 1 0 256px; max-width: 320px; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 8px; border: 1px solid transparent; border-radius: 14px; background: color-mix(in srgb, var(--etapa) 5%, var(--neutro-fundo)); transition: flex-basis var(--t-3) var(--curva), border-color var(--t-2) var(--curva), background var(--t-2) var(--curva), opacity var(--t-2) var(--curva); }
    .qdr-fechada { flex: 0 0 48px; padding: 6px 4px; }
    .qdr-pode { border-color: color-mix(in srgb, var(--etapa) 45%, transparent); }
    .qdr-sobre { background: color-mix(in srgb, var(--etapa) 14%, var(--neutro-fundo)); border-style: dashed; }
    .qdr-bloqueada { opacity: .45; }
    .qdr-faixa { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 8px 0; border: 0; border-radius: 10px; background: transparent; color: var(--tinta); font: inherit; cursor: pointer; }
    .qdr-faixa:hover { background: color-mix(in srgb, var(--etapa) 10%, transparent); }
    .qdr-faixa-nome { writing-mode: vertical-rl; font-size: 14px; font-weight: 650; white-space: nowrap; }
    .qdr-topo { flex: none; display: flex; align-items: center; gap: 8px; padding: 8px 10px 8px 6px; border-radius: 10px; border-top: 2px solid color-mix(in srgb, var(--etapa) 70%, transparent); background: color-mix(in srgb, var(--etapa) 12%, var(--superficie-solida)); }
    .qdr-recolher, .qdr-final-icone { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border: 0; border-radius: 7px; background: transparent; color: var(--tinta-2); font-size: 13px; }
    .qdr-recolher { cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .qdr-recolher:hover { background: var(--superficie-solida); color: var(--tinta); }
    .qdr-final-icone { border-radius: 50%; background: color-mix(in srgb, var(--etapa) 22%, transparent); color: var(--etapa); }
    .qdr-topo-texto { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.25; }
    .qdr-nome { font-size: 14.5px; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .qdr-topo-texto small { font-size: 12.5px; color: var(--tinta-2); }
    .qdr-n { min-width: 26px; padding: 1px 8px; border-radius: 999px; font-size: 13px; text-align: center; color: var(--tinta-2); }
    .qdr-n-cheia { background: color-mix(in srgb, var(--etapa) 26%, var(--superficie-solida)); color: var(--tinta); font-weight: 700; }
    .qdr-corpo { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 2px 2px 4px; overflow-y: auto; scrollbar-width: thin; }
    .qdr-solte { flex: none; display: flex; align-items: center; justify-content: center; gap: 6px; margin: 0; padding: 8px; border: 1px dashed var(--borda-forte); border-radius: 9px; font-size: 13px; color: var(--tinta-2); }
    .qdr-solte-ok { border-color: var(--etapa); color: var(--etapa); }
    .qdr-card { flex: none; display: flex; flex-direction: column; padding: 10px 11px; border: 1px solid var(--borda); border-radius: 11px; background: var(--superficie-elevada); box-shadow: 0 1px 2px rgba(0, 0, 0, .05); cursor: pointer; outline: none; animation: qdr-entrar var(--dur-transicao) var(--curva) var(--atraso) backwards; transition: border-color var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva), translate var(--t-2) var(--curva), opacity var(--t-2) var(--curva); }
    .qdr-card[draggable="true"] { cursor: grab; }
    .qdr-card:hover, .qdr-card:focus-visible { border-color: color-mix(in srgb, var(--etapa) 55%, var(--borda-forte)); box-shadow: 0 10px 22px -14px rgba(0, 0, 0, .5); translate: 0 -2px; }
    .qdr-card:focus-visible { outline: 2px solid color-mix(in srgb, var(--acao) 45%, transparent); outline-offset: 2px; }
    .qdr-arrastando { opacity: .4; }
    .qdr-aviso { display: flex; align-items: center; gap: 6px; margin: -10px -11px 8px; padding: 6px 11px; border-radius: 10px 10px 0 0; font-size: 13px; font-weight: 650; }
    .qdr-aviso-erro { background: var(--erro-fundo); color: var(--erro); }
    .qdr-aviso-atencao { background: var(--atencao-fundo); color: var(--atencao); }
    .qdr-aviso-acao { background: var(--ciano-fundo); color: var(--acao); }
    .qdr-card-topo { display: flex; align-items: center; gap: 8px; min-height: 24px; }
    .qdr-numero { font-size: 12.5px; font-weight: 700; color: var(--tinta-2); }
    .qdr-valor-topo { margin-left: auto; font-size: 14px; }
    .qdr-chat { height: 24px; min-width: 24px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; margin-left: auto; padding: 0 6px; border: 0; border-radius: 6px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; opacity: 0; transition: opacity var(--t-2) ease, background var(--t-2) ease, color var(--t-2) ease; }
    .qdr-card:hover .qdr-chat, .qdr-card:focus-within .qdr-chat, .qdr-chat-novas { opacity: 1; }
    .qdr-chat:hover { background: var(--ciano-fundo); color: var(--acao); }
    .qdr-chat-novas { background: var(--primario); color: var(--primario-texto); }
    .qdr-titulo { margin: 4px 0 2px; font-size: 14.5px; font-weight: 650; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .qdr-sub { font-size: 13px; color: var(--tinta-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .qdr-dados { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 10px; margin: 10px 0 0; }
    .qdr-dados dt { font-size: 12px; color: var(--tinta-2); }
    .qdr-dados dd { margin: 1px 0 0; font-size: 13.5px; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .qdr-dois { grid-column: 1 / -1; }
    .qdr-valor { font-size: 14.5px; font-weight: 700; }
    .qdr-prazo-vencido { color: var(--erro); }
    .qdr-pessoa { display: flex; align-items: center; gap: 6px; }
    .qdr-avatar { width: 20px; height: 20px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--ciano-fundo); color: var(--acao); font-size: 10px; font-weight: 700; }
    .qdr-sem { font-weight: 500; color: var(--tinta-2); }
    .qdr-tempo { display: flex; align-items: center; gap: 5px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--borda); font-size: 12.5px; color: var(--tinta-2); }
    .qdr-rodape-final { display: flex; justify-content: space-between; gap: 8px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--borda); font-size: 12.5px; color: var(--tinta-2); }
    .qdr-rodape-final span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .qdr-acao { align-self: flex-end; display: inline-flex; align-items: center; justify-content: flex-end; gap: 4px; margin-top: 6px; padding: 4px 8px; border: 0; border-radius: 7px; background: transparent; font: inherit; font-size: 13.5px; font-weight: 650; color: var(--acao); cursor: pointer; }
    .qdr-acao:hover { background: var(--ciano-fundo); }
    .qdr-prioridade { padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; background: var(--atencao-fundo); color: var(--atencao); }
    .qdr-urgente { background: var(--erro-fundo); color: var(--erro); }
    .qdr-vazia { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 28px 8px; text-align: center; font-size: 13px; color: var(--tinta-2); opacity: .8; }
    .qdr-vazia of-icone { font-size: 18px; }
    .qdr-mais { flex: none; height: 32px; border: 0; border-radius: 8px; background: var(--superficie-solida); color: var(--acao); font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer; }
    .qdr-mais:hover { background: var(--ciano-fundo); }
    @media (max-width: 700px) { .qdr { padding: 10px; scroll-snap-type: x mandatory; } .qdr-col { flex-basis: 86%; min-height: 260px; scroll-snap-align: start; } .qdr-chat { opacity: 1; } .qdr-seta { display: none; } .qdr-recolher { width: 32px; height: 32px; } }
    @media (hover: none), (pointer: coarse) { .qdr-seta { display: none; } .qdr-chat { opacity: 1; } }
    @keyframes qdr-entrar { from { opacity: 0; transform: translateY(6px); } }
    @keyframes qdr-seta { from { opacity: 0; scale: .8; } }
    @media (prefers-reduced-motion: reduce) { .qdr-card, .qdr-seta { animation: none; } .qdr-card:hover { translate: none; } }
  `,
})
export class QuadroSolicitacoes {
  readonly colunas = input.required<ColunaQuadro[]>();
  readonly chave = input('omniflow.quadro');
  readonly naoLidas = input<Map<number, number>>(new Map());
  readonly conversa = input(true);
  readonly acao = input<((s: SolicitacaoResumo) => string) | null>(null);
  readonly podeSoltar = input<((s: SolicitacaoResumo, destino: string) => boolean) | null>(null);
  readonly abrir = output<{ id: number; aba: AbaDetalhe }>();
  readonly mover = output<{ s: SolicitacaoResumo; destino: string }>();
  protected readonly numeroSc = numeroSc;
  protected readonly alertaCard = alertaCard;
  protected readonly valorTexto = valorTexto;
  protected readonly prazoDe = prazoDe;
  protected readonly diasNaEtapa = diasNaEtapa;
  protected readonly textoDias = textoDias;
  protected readonly iniciais = iniciais;
  protected readonly fechadasSalvas = signal<string[] | null>(null);
  protected readonly fechadas = computed(() => this.fechadasSalvas() ?? lerFechadas(this.chave()));
  protected readonly arrastado = signal<SolicitacaoResumo | null>(null);
  protected readonly sobre = signal<string | null>(null);
  private readonly limites = signal<Record<string, number>>({});
  private readonly trilho = viewChild.required<ElementRef<HTMLElement>>('trilho');
  protected readonly podeVoltar = signal(false);
  protected readonly podeAvancar = signal(false);
  private quadroMedir = 0;
  private quadroDeslize = 0;

  constructor() {
    const agendar = () => {
      if (!this.quadroMedir) this.quadroMedir = requestAnimationFrame(() => {
        this.quadroMedir = 0;
        this.medir();
      });
    };
    const observador = new ResizeObserver(agendar);
    let el: HTMLElement | null = null;
    afterNextRender(() => {
      el = this.trilho().nativeElement;
      observador.observe(el);
      el.addEventListener('scroll', agendar, { passive: true });
      this.medir();
    });
    inject(DestroyRef).onDestroy(() => {
      observador.disconnect();
      el?.removeEventListener('scroll', agendar);
      cancelAnimationFrame(this.quadroMedir);
      this.parar();
    });
  }

  protected total(c: ColunaQuadro): string {
    return formatarMoeda(c.itens.reduce((soma, s) => soma + (s.valorEscolhido ?? 0), 0));
  }

  protected alternar(id: string): void {
    const atual = this.fechadas();
    const novas = atual.includes(id) ? atual.filter(f => f !== id) : [...atual, id];
    this.fechadasSalvas.set(novas);
    try {
      localStorage.setItem(this.chave(), JSON.stringify(novas));
    } catch {}
    requestAnimationFrame(() => this.medir());
  }

  protected estadoDrop(coluna: string): 'pode' | 'bloqueada' | null {
    const s = this.arrastado();
    const regra = this.podeSoltar();
    if (!s || !regra) return null;
    return regra(s, coluna) ? 'pode' : 'bloqueada';
  }

  protected iniciar(evento: DragEvent, s: SolicitacaoResumo): void {
    if (!this.podeSoltar()) return;
    evento.dataTransfer?.setData('text/plain', String(s.id));
    if (evento.dataTransfer) evento.dataTransfer.effectAllowed = 'move';
    this.arrastado.set(s);
  }

  protected terminar(): void {
    this.arrastado.set(null);
    this.sobre.set(null);
  }

  protected sobreColuna(evento: DragEvent, coluna: string): void {
    if (this.estadoDrop(coluna) !== 'pode') return;
    evento.preventDefault();
    if (this.sobre() !== coluna) this.sobre.set(coluna);
  }

  protected soltar(evento: DragEvent, coluna: string): void {
    const s = this.arrastado();
    evento.preventDefault();
    this.terminar();
    if (s && this.podeSoltar()?.(s, coluna)) this.mover.emit({ s, destino: coluna });
  }

  protected medir(): void {
    const el = this.trilho().nativeElement;
    const voltar = el.scrollLeft > 4;
    const avancar = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    if (this.podeVoltar() !== voltar) this.podeVoltar.set(voltar);
    if (this.podeAvancar() !== avancar) this.podeAvancar.set(avancar);
  }

  protected deslizar(sentido: number, evento?: PointerEvent): void {
    if (evento?.pointerType === 'touch') return;
    this.parar();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('sem-animacao')) return;
    const el = this.trilho().nativeElement;
    const inicio = performance.now();
    let antes = inicio;
    const passo = (agora: number) => {
      el.scrollLeft += sentido * (agora - antes) * .7 * Math.min(1, (agora - inicio) / 350);
      antes = agora;
      if (sentido < 0 ? el.scrollLeft <= 0 : el.scrollLeft + el.clientWidth >= el.scrollWidth - 1) {
        this.quadroDeslize = 0;
        return;
      }
      this.quadroDeslize = requestAnimationFrame(passo);
    };
    this.quadroDeslize = requestAnimationFrame(passo);
  }

  protected parar(): void {
    cancelAnimationFrame(this.quadroDeslize);
    this.quadroDeslize = 0;
  }

  protected rolar(sentido: number): void {
    this.parar();
    const el = this.trilho().nativeElement;
    const passo = (el.querySelector<HTMLElement>('.qdr-col:not(.qdr-fechada)')?.offsetWidth ?? 260) + 10;
    el.scrollBy({ left: sentido * passo, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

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
