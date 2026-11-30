import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { afterRenderEffect, Component, computed, DestroyRef, ElementRef, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { Cotacao, EtapaAprovacao, Historico, Solicitacao, SolicitacaoItem } from '../../core/modelos';
import { Ficha } from '../../shared/ficha';
import { formatarMoeda } from '../../shared/formatos';
import { Icone, NomeIcone } from '../../shared/icone';
import { Painel } from '../../shared/painel';
import { numeroSc, SeloSituacao } from '../../shared/situacoes';
import { caixaSemZoom, zoomTela } from '../../core/aparencia';
import { ConversaSolicitacao } from './conversa';

export type AcaoDetalhe = 'enviar' | 'editar' | 'cancelar' | 'comparar' | 'pedir' | 'puxar' | 'reabrir' | 'aprovar' | 'reprovar';

export interface DecisaoPendente {
  comoSuperior: boolean;
  aprovador: string;
  valor: number;
  fornecedor: string;
}

const etapas = [
  { rotulo: 'Rascunho', situacoes: ['R'] },
  { rotulo: 'Cotação', situacoes: ['C', 'Q'] },
  { rotulo: 'Escolha', situacoes: ['S'] },
  { rotulo: 'Aprovação', situacoes: ['E', 'X'] },
  { rotulo: 'Ordem de compra', situacoes: ['A', 'O'] },
];

export function progressoEtapas(situacao: string): { rotulo: string; estado: 'feita' | 'atual' | 'erro' | 'futura' | 'parada' }[] {
  const atual = etapas.findIndex(e => e.situacoes.includes(situacao));
  return etapas.map((e, i) => ({
    rotulo: e.rotulo,
    estado: situacao === 'K' ? 'parada' : i < atual || (situacao === 'O' && i === atual) ? 'feita' : i === atual ? (situacao === 'X' ? 'erro' : 'atual') : 'futura',
  }));
}

const momento: Record<string, { proximo: string; comQuem: (s: Solicitacao) => string }> = {
  R: { proximo: 'Enviar para cotação', comQuem: () => 'Com você' },
  C: { proximo: 'Um comprador assumir a cotação', comQuem: () => 'Fila de compras' },
  Q: { proximo: 'O comprador reunir as propostas', comQuem: s => s.comprador ?? 'Comprador' },
  S: { proximo: 'Comparar e escolher a proposta', comQuem: () => 'Com você' },
  E: { proximo: 'O aprovador decidir', comQuem: () => 'Aprovação' },
  A: { proximo: 'O comprador emitir a ordem de compra', comQuem: s => s.comprador ?? 'Comprador' },
  O: { proximo: 'O fornecedor confirmar e entregar', comQuem: () => 'Fornecedor' },
  X: { proximo: 'Reabrir a escolha ou cancelar', comQuem: () => 'Com você' },
  K: { proximo: 'Nada: a solicitação foi encerrada', comQuem: () => '—' },
};

const acoesPorSituacao: Record<string, { principal?: AcaoDetalhe; secundarias: AcaoDetalhe[]; menu: AcaoDetalhe[] }> = {
  R: { principal: 'enviar', secundarias: ['editar'], menu: ['cancelar'] },
  C: { secundarias: [], menu: ['cancelar'] },
  Q: { secundarias: [], menu: ['cancelar'] },
  S: { principal: 'comparar', secundarias: ['pedir'], menu: ['cancelar'] },
  E: { secundarias: ['puxar'], menu: [] },
  X: { principal: 'reabrir', secundarias: [], menu: ['cancelar'] },
};

const rotulosAcao: Record<AcaoDetalhe, { texto: string; icone: NomeIcone }> = {
  enviar: { texto: 'Enviar para cotação', icone: 'enviar' },
  editar: { texto: 'Editar', icone: 'editar' },
  cancelar: { texto: 'Cancelar solicitação', icone: 'x' },
  comparar: { texto: 'Comparar propostas', icone: 'balanca' },
  pedir: { texto: 'Pedir mais cotações', icone: 'desfazer' },
  puxar: { texto: 'Puxar de volta', icone: 'desfazer' },
  reabrir: { texto: 'Reabrir escolha', icone: 'desfazer' },
  aprovar: { texto: 'Aprovar', icone: 'check' },
  reprovar: { texto: 'Reprovar', icone: 'x' },
};

const situacoesRota: Record<string, { rotulo: string; selo: string; icone: NomeIcone }> = {
  P: { rotulo: 'Aguardando', selo: 'selo-lavanda', icone: 'relogio' },
  A: { rotulo: 'Aprovada', selo: 'selo-sucesso', icone: 'check' },
  R: { rotulo: 'Reprovada', selo: 'selo-erro', icone: 'x' },
  I: { rotulo: 'Substituída', selo: 'selo-neutro', icone: 'menos' },
};

const ABERTAS = ['R', 'C', 'Q', 'S', 'E', 'A'];
const CHAVE_SECOES = 'omniflow.detalhe.fechadas';
const CHAVE_INFO = 'omniflow.detalhe.info';

export type AbaDetalhe = 'resumo' | 'propostas' | 'historico' | 'conversa';

function ler<T>(chave: string, padrao: T): T {
  try {
    const valor = localStorage.getItem(chave);
    return valor === null ? padrao : (JSON.parse(valor) as T);
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: unknown): void {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {}
}

@Component({
  selector: 'of-detalhe-solicitacao',
  imports: [DatePipe, DecimalPipe, CurrencyPipe, Icone, SeloSituacao, ConversaSolicitacao, Painel, Ficha],
  templateUrl: './detalhe-solicitacao.html',
  styleUrl: './detalhe-solicitacao.css',
})
export class DetalheSolicitacao {
  readonly solicitacao = input.required<Solicitacao>();
  readonly historico = input<Historico[]>([]);
  readonly propostas = input<Cotacao[]>([]);
  readonly prioridades = input.required<Record<string, string>>();
  readonly rotuloAcao = input.required<(acao: string) => string>();
  readonly mostraDetalhe = input.required<(acao: string) => boolean>();
  readonly naoLidas = input(0);
  readonly abaInicial = input<AbaDetalhe>('resumo');
  readonly decisao = input<DecisaoPendente | null>(null);
  readonly rota = input<EtapaAprovacao[]>([]);
  protected readonly aprovadorPendente = computed(() => this.rota().find(e => e.situacao === 'P')?.aprovador ?? null);
  protected readonly fotoAberta = signal<SolicitacaoItem | null>(null);
  readonly acao = output<AcaoDetalhe>();
  readonly naoLidasMudou = output<number>();

  protected readonly numeroSc = numeroSc;
  protected readonly rotulos = rotulosAcao;
  protected readonly situacoesRota = situacoesRota;
  protected readonly aba = linkedSignal<AbaDetalhe>(() => (this.abaInicial() === 'conversa' ? 'resumo' : this.abaInicial()));
  protected readonly conversaAberta = linkedSignal(() => this.abaInicial() === 'conversa');
  protected readonly fechadas = signal(new Set<string>(ler<string[]>(CHAVE_SECOES, [])));
  protected readonly larguraInfo = signal(ler<number>(CHAVE_INFO, 340));
  protected readonly arrastando = signal(false);
  private readonly barraAbas = viewChild<ElementRef<HTMLElement>>('barraAbas');
  private readonly corpo = viewChild<ElementRef<HTMLElement>>('corpo');

  constructor() {
    let observado: HTMLElement | null = null;
    let quadro = 0;
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(() => {
        quadro = 0;
        this.posicionarIndicador();
      });
    };
    const observador = new ResizeObserver(agendar);
    inject(DestroyRef).onDestroy(() => {
      observador.disconnect();
      cancelAnimationFrame(quadro);
    });
    afterRenderEffect(() => {
      this.aba();
      this.contadorConversa();
      const barra = this.barraAbas()?.nativeElement;
      if (barra && barra !== observado) {
        if (observado) observador.unobserve(observado);
        observador.observe(barra);
        observado = barra;
      }
      this.posicionarIndicador();
    });
  }

  private posicionarIndicador(): void {
    const barra = this.barraAbas()?.nativeElement;
    const ativa = barra?.querySelector<HTMLElement>('.dts-aba-ativa');
    const indicador = barra?.querySelector<HTMLElement>('.dts-indicador');
    if (!barra || !ativa || !indicador) return;
    indicador.style.width = `${ativa.offsetWidth}px`;
    indicador.style.transform = `translateX(${ativa.offsetLeft}px)`;
  }

  protected alternarSecao(id: string): void {
    this.fechadas.update(atual => {
      const novo = new Set(atual);
      if (!novo.delete(id)) novo.add(id);
      gravar(CHAVE_SECOES, [...novo]);
      return novo;
    });
  }

  protected arrastar(evento: PointerEvent): void {
    const corpo = this.corpo()?.nativeElement;
    if (!corpo || evento.button !== 0) return;
    const divisor = evento.currentTarget as HTMLElement;
    divisor.setPointerCapture(evento.pointerId);
    this.arrastando.set(true);
    const caixa = caixaSemZoom(corpo);
    const zoom = zoomTela();
    const mover = (e: PointerEvent) => {
      const largura = e.clientX / zoom - caixa.left;
      this.larguraInfo.set(largura < 150 ? 0 : Math.round(Math.min(Math.max(largura, 260), caixa.width * 0.62)));
    };
    const soltar = () => {
      divisor.removeEventListener('pointermove', mover);
      divisor.removeEventListener('pointerup', soltar);
      divisor.removeEventListener('pointercancel', soltar);
      this.arrastando.set(false);
      gravar(CHAVE_INFO, this.larguraInfo());
    };
    divisor.addEventListener('pointermove', mover);
    divisor.addEventListener('pointerup', soltar);
    divisor.addEventListener('pointercancel', soltar);
  }

  protected alternarInfo(): void {
    this.larguraInfo.update(l => (l === 0 ? 340 : 0));
    gravar(CHAVE_INFO, this.larguraInfo());
  }

  protected ajustarInfo(passo: number): void {
    const corpo = this.corpo()?.nativeElement;
    const maximo = corpo ? corpo.clientWidth * 0.62 : 600;
    this.larguraInfo.update(l => Math.round(Math.min(Math.max((l || 260) + passo, 260), maximo)));
    gravar(CHAVE_INFO, this.larguraInfo());
  }
  protected readonly menuAberto = signal(false);
  protected readonly pendentesConversa = signal<number | null>(null);
  protected readonly contadorConversa = computed(() => this.pendentesConversa() ?? this.naoLidas());

  protected readonly acoes = computed<{ principal?: AcaoDetalhe; secundarias: AcaoDetalhe[]; menu: AcaoDetalhe[] }>(() =>
    this.decisao() && this.solicitacao().situacao === 'E'
      ? { principal: 'aprovar', secundarias: ['reprovar'], menu: [] }
      : acoesPorSituacao[this.solicitacao().situacao] ?? { secundarias: [], menu: [] });

  protected readonly etapas = computed(() => progressoEtapas(this.solicitacao().situacao));

  protected readonly momento = computed(() => momento[this.solicitacao().situacao] ?? momento['K']);

  protected readonly diasNaEtapa = computed(() => {
    const ultimo = this.historico().at(-1)?.dataHora ?? this.solicitacao().dataCriacao;
    return Math.max(0, Math.floor((Date.now() - new Date(ultimo).getTime()) / 86400000));
  });

  protected readonly tempoNaEtapa = computed(() => {
    const dias = this.diasNaEtapa();
    return dias === 0 ? 'desde hoje' : `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  });

  protected readonly escolhida = computed(() => this.propostas().find(p => p.id === this.solicitacao().idCotacaoEscolhida) ?? null);

  protected readonly valor = computed(() => this.escolhida()?.valorTotal ?? this.propostas().find(p => p.menorValor)?.valorTotal ?? null);

  protected readonly alerta = computed<{ tom: 'erro' | 'atencao' | 'acao'; titulo: string; texto?: string; botao?: AcaoDetalhe } | null>(() => {
    const s = this.solicitacao();
    const d = this.decisao();
    if (d && s.situacao === 'E') {
      return {
        tom: 'acao',
        titulo: d.comoSuperior ? `Você pode decidir no lugar de ${d.aprovador}` : 'Esperando a sua decisão',
        texto: `${formatarMoeda(d.valor)} com ${d.fornecedor}. ${d.comoSuperior ? 'Como superior, a sua decisão vale pela de quem foi escolhido.' : 'Aprove ou reprove com uma justificativa.'}`,
        botao: 'aprovar',
      };
    }
    if (s.situacao === 'K') return { tom: 'erro', titulo: 'Solicitação cancelada', texto: s.motivoCancelamento ?? 'Sem motivo informado.' };
    if (s.situacao === 'X') {
      const motivo = [...this.historico()].reverse().find(h => h.acao === 'REPROVACAO')?.detalhes;
      return { tom: 'erro', titulo: 'Reprovada na aprovação', texto: motivo ?? 'Reabra a escolha para tentar outra proposta.', botao: 'reabrir' };
    }
    if (s.situacao === 'S') return { tom: 'acao', titulo: 'As propostas chegaram', texto: 'Compare e escolha a que faz mais sentido para seguir para aprovação.', botao: 'comparar' };
    if (s.situacao === 'R') return { tom: 'acao', titulo: 'Ainda é um rascunho', texto: 'Ninguém vê esta solicitação até você enviar para cotação.', botao: 'enviar' };
    const atraso = this.atraso();
    if (atraso > 0 && ABERTAS.includes(s.situacao)) {
      return { tom: 'erro', titulo: `Prazo vencido há ${atraso} ${atraso === 1 ? 'dia' : 'dias'}`, texto: 'Combine com o comprador pela conversa.' };
    }
    if (atraso === 0 && ABERTAS.includes(s.situacao)) return { tom: 'atencao', titulo: 'Vence hoje' };
    return null;
  });

  protected readonly grupos = computed(() => {
    const hoje = new Date().toLocaleDateString('sv-SE');
    const ontem = new Date(Date.now() - 86400000).toLocaleDateString('sv-SE');
    const mapa = new Map<string, Historico[]>();
    for (const h of [...this.historico()].reverse()) {
      const chave = new Date(h.dataHora).toLocaleDateString('sv-SE');
      mapa.set(chave, [...(mapa.get(chave) ?? []), h]);
    }
    return [...mapa.entries()].map(([chave, itens]) => ({
      rotulo: chave === hoje ? 'Hoje' : chave === ontem ? 'Ontem' : new Date(chave + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }),
      itens,
    }));
  });

  protected executar(acao: AcaoDetalhe): void {
    this.menuAberto.set(false);
    this.acao.emit(acao);
  }

  protected conversaLida(n: number): void {
    this.pendentesConversa.set(n);
    this.naoLidasMudou.emit(n);
  }

  private atraso(): number {
    const necessidade = this.solicitacao().dataNecessidade;
    if (!necessidade) return -1;
    const [a, m, d] = necessidade.slice(0, 10).split('-').map(Number);
    const hoje = new Date();
    return Math.round((new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime() - new Date(a, m - 1, d).getTime()) / 86400000);
  }
}
