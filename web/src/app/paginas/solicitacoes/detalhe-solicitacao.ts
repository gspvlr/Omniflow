import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { afterRenderEffect, Component, computed, DestroyRef, ElementRef, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { Cotacao, EtapaAprovacao, Historico, Solicitacao, SolicitacaoItem } from '../../core/modelos';
import { Ficha } from '../../shared/ficha';
import { formatarMoeda } from '../../shared/formatos';
import { Icone, NomeIcone } from '../../shared/icone';
import { EventoTempo, LinhaTempo } from '../../shared/linha-tempo';
import { Painel } from '../../shared/painel';
import { etapaDe, etapasSolicitacao, numeroSc, SeloSituacao } from '../../shared/situacoes';
import { caixaSemZoom, zoomTela } from '../../core/aparencia';
import { ConversaSolicitacao } from './conversa';

export type AcaoDetalhe = 'cancelar' | 'comparar' | 'pedir' | 'puxar' | 'reabrir' | 'aprovar' | 'reprovar' | 'assumir' | 'cotar' | 'devolver' | 'emitir';

export interface DecisaoPendente {
  comoSuperior: boolean;
  aprovador: string;
  valor: number;
  fornecedor: string;
}

const etapasFluxo = etapasSolicitacao.filter(e => e.id !== 'cancelada');

export function progressoEtapas(s: { situacao: string; dataConclusao?: string | null }): { rotulo: string; estado: 'feita' | 'atual' | 'erro' | 'futura' | 'parada' }[] {
  const etapa = etapaDe(s);
  const atual = etapasFluxo.findIndex(e => e.id === etapa);
  return etapasFluxo.map((e, i) => ({
    rotulo: e.id === 'concluida' ? 'Concluída' : e.rotulo,
    estado: s.situacao === 'K' ? 'parada' : i < atual || (etapa === 'concluida' && i === atual) ? 'feita' : i === atual ? (s.situacao === 'X' ? 'erro' : 'atual') : 'futura',
  }));
}

const momento: Record<string, { proximo: string; comQuem: (s: Solicitacao) => string }> = {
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
  C: { secundarias: [], menu: ['cancelar'] },
  Q: { secundarias: [], menu: ['cancelar'] },
  S: { principal: 'comparar', secundarias: ['pedir'], menu: ['cancelar'] },
  E: { secundarias: ['puxar'], menu: [] },
  X: { principal: 'reabrir', secundarias: [], menu: ['cancelar'] },
};

const acoesComprador: Record<string, { principal?: AcaoDetalhe; secundarias: AcaoDetalhe[]; menu: AcaoDetalhe[] }> = {
  C: { principal: 'assumir', secundarias: [], menu: [] },
  Q: { principal: 'cotar', secundarias: ['devolver'], menu: [] },
  A: { principal: 'emitir', secundarias: [], menu: [] },
};

const DESTINO_DA_ACAO: Partial<Record<AcaoDetalhe, string>> = {
  assumir: 'Em cotação', comparar: 'Em aprovação', aprovar: 'Aprovada', emitir: 'Pedido emitido', reabrir: 'Análise de propostas',
};

const rotulosAcao: Record<AcaoDetalhe, { texto: string; icone: NomeIcone }> = {
  cancelar: { texto: 'Cancelar solicitação', icone: 'x' },
  comparar: { texto: 'Comparar propostas', icone: 'balanca' },
  pedir: { texto: 'Pedir mais cotações', icone: 'desfazer' },
  puxar: { texto: 'Puxar de volta', icone: 'desfazer' },
  reabrir: { texto: 'Reabrir escolha', icone: 'desfazer' },
  aprovar: { texto: 'Aprovar', icone: 'check' },
  reprovar: { texto: 'Reprovar', icone: 'x' },
  assumir: { texto: 'Assumir cotação', icone: 'carrinho' },
  cotar: { texto: 'Cotar', icone: 'moeda' },
  devolver: { texto: 'Devolver à fila', icone: 'desfazer' },
  emitir: { texto: 'Emitir OC', icone: 'arquivo' },
};

const situacoesRota: Record<string, { rotulo: string; selo: string; icone: NomeIcone }> = {
  P: { rotulo: 'Aguardando', selo: 'selo-lavanda', icone: 'relogio' },
  A: { rotulo: 'Aprovada', selo: 'selo-sucesso', icone: 'check' },
  R: { rotulo: 'Reprovada', selo: 'selo-erro', icone: 'x' },
  I: { rotulo: 'Substituída', selo: 'selo-neutro', icone: 'menos' },
};

const ABERTAS = ['C', 'Q', 'S', 'E', 'A'];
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
  imports: [DatePipe, DecimalPipe, CurrencyPipe, Icone, SeloSituacao, ConversaSolicitacao, Painel, Ficha, LinhaTempo],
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
  readonly comprador = input<number | null>(null);
  readonly podeDevolver = input(true);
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

  protected readonly acoes = computed<{ principal?: AcaoDetalhe; secundarias: AcaoDetalhe[]; menu: AcaoDetalhe[] }>(() => {
    const s = this.solicitacao();
    const eu = this.comprador();
    if (eu !== null) {
      const meu = s.situacao === 'C' || s.idComprador === eu;
      const base = meu ? acoesComprador[s.situacao] ?? { secundarias: [], menu: [] } : { secundarias: [], menu: [] };
      return { ...base, secundarias: base.secundarias.filter(a => a !== 'devolver' || this.podeDevolver()) };
    }
    return this.decisao() && s.situacao === 'E'
      ? { principal: 'aprovar', secundarias: ['reprovar'], menu: [] }
      : acoesPorSituacao[s.situacao] ?? { secundarias: [], menu: [] };
  });

  protected readonly etapas = computed(() => {
    const principal = this.acoes().principal;
    const destino = principal ? DESTINO_DA_ACAO[principal] : undefined;
    return progressoEtapas(this.solicitacao()).map(e => ({ ...e, acao: e.estado === 'futura' && e.rotulo === destino ? principal : undefined }));
  });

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
    const eu = this.comprador();
    if (eu !== null && s.situacao === 'C') return { tom: 'acao', titulo: 'Na fila de compras', texto: 'Assuma para começar a cotar com os fornecedores.', botao: 'assumir' };
    if (eu !== null && s.situacao === 'Q' && s.idComprador === eu) return { tom: 'acao', titulo: 'Em cotação com você', texto: 'Lance as propostas e envie para o solicitante escolher.', botao: 'cotar' };
    if (eu !== null && s.situacao === 'S') return { tom: 'acao', titulo: 'Com o solicitante', texto: 'As propostas foram enviadas. Falta a escolha de quem pediu.' };
    if (eu !== null && s.situacao === 'X') return { tom: 'erro', titulo: 'Reprovada na aprovação', texto: 'O solicitante pode reabrir a escolha ou cancelar.' };
    if (eu !== null && s.situacao === 'A' && s.idComprador === eu) return { tom: 'acao', titulo: 'Aprovada', texto: 'Emita a ordem de compra para o fornecedor escolhido.', botao: 'emitir' };
    if (s.situacao === 'K') return { tom: 'erro', titulo: 'Solicitação cancelada', texto: s.motivoCancelamento ?? 'Sem motivo informado.' };
    if (s.situacao === 'X') {
      const motivo = [...this.historico()].reverse().find(h => h.acao === 'REPROVACAO')?.detalhes;
      return { tom: 'erro', titulo: 'Reprovada na aprovação', texto: motivo ?? 'Reabra a escolha para tentar outra proposta.', botao: 'reabrir' };
    }
    if (s.situacao === 'S') return { tom: 'acao', titulo: 'As propostas chegaram', texto: 'Compare e escolha a que faz mais sentido para seguir para aprovação.', botao: 'comparar' };
    const atraso = this.atraso();
    if (atraso > 0 && ABERTAS.includes(s.situacao)) {
      return { tom: 'erro', titulo: `Prazo vencido há ${atraso} ${atraso === 1 ? 'dia' : 'dias'}`, texto: 'Combine com o comprador pela conversa.' };
    }
    if (atraso === 0 && ABERTAS.includes(s.situacao)) return { tom: 'atencao', titulo: 'Vence hoje' };
    return null;
  });

  protected readonly eventos = computed<EventoTempo[]>(() => this.historico().map(h => ({
    dataHora: h.dataHora, titulo: this.rotuloAcao()(h.acao), usuario: h.usuario,
    detalhe: this.mostraDetalhe()(h.acao) ? h.detalhes : null,
  })));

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
