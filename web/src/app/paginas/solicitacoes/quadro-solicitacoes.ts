import { DatePipe } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { SolicitacaoResumo } from '../../core/modelos';
import { Icone } from '../../shared/icone';
import { numeroSc } from '../../shared/situacoes';
import { alertaCard, prazoDe, valorTexto } from './apresentacao';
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
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, Icone],
  template: `
    @if (podeVoltar()) {
      <button type="button" class="qdr-seta qdr-seta-esq" aria-label="Ver etapas anteriores" (click)="rolar(-1)" (mouseenter)="deslizar(-1)" (mouseleave)="parar()"><of-icone nome="esquerda" /></button>
    }
    @if (podeAvancar()) {
      <button type="button" class="qdr-seta qdr-seta-dir" aria-label="Ver próximas etapas" (click)="rolar(1)" (mouseenter)="deslizar(1)" (mouseleave)="parar()"><of-icone nome="direita" /></button>
    }
    <div #trilho class="qdr" role="list" aria-label="Solicitações por etapa">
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
                  <span class="qdr-numero codigo">{{ numeroSc(s.numero) }}</span>
                  @if (s.prioridade === 'URGENTE' || s.prioridade === 'ALTA') {
                    <span class="qdr-prioridade" [class.qdr-urgente]="s.prioridade === 'URGENTE'">{{ s.prioridade === 'URGENTE' ? 'Urgente' : 'Alta' }}</span>
                  }
                  @if ((naoLidas().get(s.id) ?? 0) > 0) {
                    <button type="button" class="qdr-chat qdr-chat-novas" [attr.aria-label]="naoLidas().get(s.id) + ' mensagens novas na conversa'"
                      (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'conversa' })"><of-icone nome="conversa" /> {{ naoLidas().get(s.id) }}</button>
                  } @else {
                    <button type="button" class="qdr-chat" aria-label="Abrir a conversa" data-dica="Conversa&#10;Fale com o comprador e os aprovadores"
                      (click)="$event.stopPropagation(); abrir.emit({ id: s.id, aba: 'conversa' })"><of-icone nome="conversa" /></button>
                  }
                </div>
                <strong class="qdr-titulo">{{ s.titulo }}</strong>
                <div class="qdr-dados">
                  <b class="qdr-valor num">{{ valorTexto(s) }}</b>
                  <span class="qdr-prazo num" [class.qdr-prazo-vencido]="prazoDe(s)?.atrasada" [attr.data-dica-data]="s.dataNecessidade"
                    [attr.data-dica]="'Necessário até ' + (s.dataNecessidade | date: 'dd/MM/yyyy') + (prazoDe(s) ? '\\n' + prazoDe(s)!.texto : '')"><of-icone nome="calendario" /> {{ s.dataNecessidade | date: 'dd/MM' }}</span>
                </div>
                <span class="qdr-pessoa"><of-icone nome="usuario" /> {{ s.comprador || (s.situacao === 'R' ? 'Ainda não enviada' : s.situacao === 'K' ? 'Sem comprador' : 'Na fila do comprador') }}</span>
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
    :host { position: relative; flex: 1; min-height: 0; display: flex; border-top: 1px solid var(--borda); }
    .qdr { flex: 1; min-width: 0; display: flex; gap: 12px; padding: 14px 16px; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; }
    .qdr::-webkit-scrollbar { display: none; }
    .qdr-seta { position: absolute; z-index: 3; top: 50%; width: 40px; height: 40px; display: grid; place-items: center; border: 1px solid var(--borda-forte); border-radius: 50%; background: var(--superficie-elevada); color: var(--acao); font-size: 17px; box-shadow: var(--sombra-elevada); cursor: pointer; translate: 0 -50%; animation: qdr-seta var(--dur-pop) var(--curva) var(--atraso) backwards; transition: background var(--dur-micro) var(--curva), border-color var(--dur-micro) var(--curva), scale var(--dur-micro) var(--curva); }
    .qdr-seta:hover { border-color: var(--acao); background: var(--ciano-fundo); scale: 1.06; }
    .qdr-seta-esq { left: 8px; }
    .qdr-seta-dir { right: 8px; }
    .qdr-col { flex: 1 0 248px; max-width: 340px; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 8px; border-radius: 14px; background: color-mix(in srgb, var(--etapa) 6%, var(--neutro-fundo)); scroll-snap-align: start; }
    .qdr-topo { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; border-radius: 9px; background: color-mix(in srgb, var(--etapa) 16%, var(--superficie-solida)); }
    .qdr-nome { font-size: 14.5px; font-weight: 650; }
    .qdr-n { min-width: 26px; padding: 1px 8px; border-radius: 999px; font-size: 13px; text-align: center; color: var(--tinta-2); }
    .qdr-n-cheia { background: color-mix(in srgb, var(--etapa) 30%, var(--superficie-solida)); color: var(--tinta); font-weight: 700; }
    .qdr-corpo { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 2px 2px 4px; overflow-y: auto; scrollbar-width: thin; }
    .qdr-card { flex: none; display: flex; flex-direction: column; padding: 10px 11px; border: 1px solid var(--borda); border-radius: 11px; background: var(--superficie-elevada); box-shadow: 0 1px 2px rgba(0, 0, 0, .05); cursor: pointer; outline: none; animation: qdr-entrar var(--dur-transicao) var(--curva) var(--atraso) backwards; transition: border-color var(--dur-micro) var(--curva), box-shadow var(--dur-micro) var(--curva), translate var(--dur-micro) var(--curva); }
    .qdr-card:hover, .qdr-card:focus-visible { border-color: color-mix(in srgb, var(--etapa) 55%, var(--borda-forte)); box-shadow: 0 10px 22px -14px rgba(0, 0, 0, .5); translate: 0 -2px; }
    .qdr-card:focus-visible { outline: 2px solid color-mix(in srgb, var(--acao) 45%, transparent); outline-offset: 2px; }
    .qdr-aviso { display: flex; align-items: center; gap: 6px; margin: -10px -11px 8px; padding: 6px 11px; border-radius: 10px 10px 0 0; font-size: 13.5px; font-weight: 650; }
    .qdr-aviso-erro { background: var(--erro-fundo); color: var(--erro); }
    .qdr-aviso-atencao { background: var(--atencao-fundo); color: var(--atencao); }
    .qdr-aviso-acao { background: var(--ciano-fundo); color: var(--acao); }
    .qdr-card-topo { display: flex; align-items: center; gap: 8px; min-height: 24px; }
    .qdr-numero { font-size: 13px; font-weight: 700; color: var(--tinta-2); }
    .qdr-chat { height: 24px; min-width: 24px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; margin-left: auto; padding: 0 6px; border: 0; border-radius: 6px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; opacity: 0; transition: opacity var(--t-2) ease, background var(--t-2) ease, color var(--t-2) ease; }
    .qdr-card:hover .qdr-chat, .qdr-card:focus-within .qdr-chat, .qdr-chat-novas { opacity: 1; }
    .qdr-chat:hover { background: var(--ciano-fundo); color: var(--acao); }
    .qdr-chat-novas { background: var(--primario); color: var(--primario-texto); }
    .qdr-chat-novas:hover { background: var(--primario-hover); color: var(--primario-texto); }
    .qdr-titulo { margin: 4px 0 10px; font-size: 15px; font-weight: 650; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .qdr-dados { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .qdr-valor { font-size: 15.5px; font-weight: 700; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .qdr-prazo { flex: none; display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; background: var(--neutro-fundo); font-size: 13px; font-weight: 600; color: var(--tinta-2); }
    .qdr-prazo-vencido { background: var(--erro-fundo); color: var(--erro); }
    .qdr-pessoa { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 13.5px; color: var(--tinta-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .qdr-prioridade { padding: 1px 6px; border-radius: 4px; font-size: 11.5px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; background: var(--atencao-fundo); color: var(--atencao); }
    .qdr-urgente { background: var(--erro-fundo); color: var(--erro); }
    .qdr-vazia { padding: 18px 8px; text-align: center; font-size: 13.5px; color: var(--tinta-2); opacity: .75; }
    .qdr-mais { flex: none; height: 32px; border: 0; border-radius: 8px; background: var(--superficie-solida); color: var(--acao); font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer; transition: background var(--t-2) ease; }
    .qdr-mais:hover { background: var(--ciano-fundo); }
    @keyframes qdr-entrar { from { opacity: 0; transform: translateY(6px); } }
    @keyframes qdr-seta { from { opacity: 0; scale: .8; } }
    @media (max-width: 700px) { .qdr { scroll-snap-type: x mandatory; } .qdr-col { flex-basis: 82%; } .qdr-chat { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .qdr-card, .qdr-seta { animation: none; } .qdr-card:hover { translate: none; } }
  `,
})
export class QuadroSolicitacoes {
  readonly colunas = input.required<ColunaQuadro[]>();
  readonly naoLidas = input.required<Map<number, number>>();
  readonly abrir = output<{ id: number; aba: AbaDetalhe }>();
  protected readonly numeroSc = numeroSc;
  protected readonly alertaCard = alertaCard;
  protected readonly valorTexto = valorTexto;
  protected readonly prazoDe = prazoDe;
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

  protected medir(): void {
    const el = this.trilho().nativeElement;
    const voltar = el.scrollLeft > 4;
    const avancar = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    if (this.podeVoltar() !== voltar) this.podeVoltar.set(voltar);
    if (this.podeAvancar() !== avancar) this.podeAvancar.set(avancar);
  }

  protected deslizar(sentido: number): void {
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
    const passo = (el.querySelector<HTMLElement>('.qdr-col')?.offsetWidth ?? 260) + 12;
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
