import { Component, computed, DestroyRef, effect, ElementRef, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { caixaSemZoom, telaSemZoom } from '../../core/aparencia';
import { AuthService } from '../../core/auth';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Cotacao, EtapaAprovacao, Historico, Opcao, Prioridade, Solicitacao, SolicitacaoDados, SolicitacaoResumo } from '../../core/modelos';
import { Cabecalho } from '../../shared/cabecalho';
import { Dialogo } from '../../shared/dialogo';
import { Icone } from '../../shared/icone';
import { Exportacao, Exportar } from '../../shared/exportar';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, FiltroPeriodo, noPeriodo, OpcaoFiltro, Periodo, resumoOpcoes } from '../../shared/filtros/filtros';
import { CompararPropostas } from './comparar-propostas';
import { colunasDoFunil, historicoComDetalhe, prazoDe, prioridades, rotuloHistorico } from './apresentacao';
import { AbaDetalhe, AcaoDetalhe, DetalheSolicitacao } from './detalhe-solicitacao';
import { Previa, PreviaSolicitacao } from './previa-solicitacao';
import { QuadroSolicitacoes } from './quadro-solicitacoes';
import { SolicitacoesService } from './solicitacoes.service';
import { Painel } from '../../shared/painel';
import { etapaDe, etapasSolicitacao, numeroSc, situacoesSolicitacao } from '../../shared/situacoes';
import { ListaSolicitacoes } from './lista-solicitacoes';
import { NgTemplateOutlet } from '@angular/common';
import { novaSolicitacaoAberta } from './abrir-nova';
import { Carregando } from '../../shared/carregando';

const CHAVE_MODO = 'omniflow.solicitacoes.modo';
const CANCELAVEIS = ['C', 'Q', 'S', 'X'];

function lerModo(): 'lista' | 'quadro' {
  try {
    return localStorage.getItem(CHAVE_MODO) === 'quadro' ? 'quadro' : 'lista';
  } catch {
    return 'lista';
  }
}

@Component({
  selector: 'of-solicitacoes',
  imports: [Carregando, Dialogo, CompararPropostas, BarraFiltros, FiltroBusca, FiltroChip, FiltroOpcoes, FiltroPeriodo, Cabecalho, Icone, DetalheSolicitacao, Exportar, Painel, QuadroSolicitacoes, PreviaSolicitacao, ListaSolicitacoes, NgTemplateOutlet],
  templateUrl: './solicitacoes.html',
  styleUrl: './solicitacoes.css',
})
export class Solicitacoes implements OnInit {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly auth = inject(AuthService);

  protected readonly numeroSc = numeroSc;
  protected readonly prioridades = prioridades;
  protected readonly resumo = resumoOpcoes;
  protected readonly opcoesPrioridade: OpcaoFiltro[] = Object.entries(prioridades).map(([id, texto]) => ({ id, texto }));

  private readonly recebidas = signal<SolicitacaoResumo[]>([]);
  private readonly eu = computed(() => this.auth.usuario()?.id ?? 0);
  protected readonly veOutros = computed(() => this.recebidas().some(s => s.idSolicitante !== this.eu()));
  protected readonly escopoEscolhido = signal<'minhas' | 'todas' | null>(null);
  protected readonly escopo = computed(() => this.escopoEscolhido() ?? (this.recebidas().some(s => s.idSolicitante === this.eu()) ? 'minhas' : 'todas'));
  protected readonly lista = computed(() => (this.escopo() === 'minhas' ? this.recebidas().filter(s => s.idSolicitante === this.eu()) : this.recebidas()));
  protected readonly tituloPagina = computed(() => (this.escopo() === 'minhas' ? 'Minhas solicitações' : 'Solicitações'));
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly filtroDepartamentos = signal<string[]>([]);
  protected readonly filtroPrioridades = signal<string[]>([]);
  protected readonly filtroEtapas = signal<string[]>([]);
  protected readonly opcoesEtapa: OpcaoFiltro[] = etapasSolicitacao.map(e => ({ id: e.id, texto: e.rotulo }));
  protected readonly periodo = signal<Periodo | null>(null);
  readonly sc = input<string>();
  protected readonly naoLidas = signal(new Map<number, number>());
  protected readonly modo = signal(lerModo());
  protected readonly abaDetalhe = signal<AbaDetalhe>('resumo');
  protected readonly previa = signal<Previa | null>(null);
  protected readonly prazo = prazoDe;
  private esperaPrevia?: ReturnType<typeof setTimeout>;
  protected readonly quadro = computed(() => colunasDoFunil(this.base()));
  protected readonly podeSoltar = (s: SolicitacaoResumo, destino: string) =>
    destino === 'cancelada' && s.idSolicitante === this.eu() && CANCELAVEIS.includes(s.situacao);
  protected readonly cancelando = signal<SolicitacaoResumo | null>(null);
  protected readonly temFiltro = computed(() =>
    !!this.busca() || this.filtroEtapas().length > 0 || this.filtroDepartamentos().length > 0 || this.filtroPrioridades().length > 0 || !!this.periodo());
  protected readonly opcoesDepartamento = computed(() =>
    [...new Map(this.lista().map(s => [String(s.idDepartamento), s.departamento])).entries()]
      .map(([id, texto]) => ({ id, texto }))
      .sort((a, b) => a.texto.localeCompare(b.texto, 'pt-BR')));
  protected readonly base = computed(() => {
    const busca = this.busca().trim();
    return this.lista().filter(s =>
      (!busca || numeroSc(s.numero).includes(busca.toUpperCase()) || String(s.numero) === busca || contem(s.titulo, busca) || contem(s.departamento, busca)) &&
      (this.filtroDepartamentos().length === 0 || this.filtroDepartamentos().includes(String(s.idDepartamento))) &&
      (this.filtroPrioridades().length === 0 || this.filtroPrioridades().includes(s.prioridade)) &&
      (this.filtroEtapas().length === 0 || this.filtroEtapas().includes(etapaDe(s))) &&
      noPeriodo(s.dataCriacao, this.periodo()));
  });

  protected readonly detalhe = signal<Solicitacao | null>(null);
  protected readonly historico = signal<Historico[]>([]);
  protected readonly propostasDetalhe = signal<Cotacao[]>([]);
  protected readonly rotaDetalhe = signal<EtapaAprovacao[]>([]);
  protected readonly rotuloAcaoFn = (acao: string) => this.rotuloAcao(acao);
  protected readonly mostraDetalheFn = (acao: string) => this.mostraDetalhe(acao);
  protected readonly acaoMotivo = signal<'cancelar' | 'pedir' | null>(null);
  protected readonly motivo = signal('');
  protected readonly comparando = signal<Solicitacao | null>(null);
  private readonly router = inject(Router);
  private readonly listaRolavel = viewChild<ElementRef<HTMLElement>>('listaRolavel');
  private rolandoAte = 0;

  constructor() {
    const relogio = setInterval(() => this.carregarNaoLidas(), 30000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(relogio);
      clearTimeout(this.esperaPrevia);
    });
    effect(aoLimpar => {
      const el = this.listaRolavel()?.nativeElement;
      if (!el) return;
      const aoRolar = () => {
        this.rolandoAte = performance.now() + 180;
        if (this.esperaPrevia || this.previa()) this.esconderPrevia();
      };
      el.addEventListener('scroll', aoRolar, { passive: true });
      aoLimpar(() => el.removeEventListener('scroll', aoRolar));
    });
  }

  async ngOnInit(): Promise<void> {
    await this.carregar();
    const sc = Number(this.sc());
    if (sc) await this.abrir(sc);
  }

  protected novaSolicitacao(): void {
    novaSolicitacaoAberta.set(true);
  }

  protected linkDe(id: number): string {
    return `${location.origin}/solicitacoes?sc=${id}`;
  }

  protected fecharDetalhe(): void {
    this.detalhe.set(null);
    this.router.navigate([], { queryParams: { sc: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected acaoDetalhe(s: Solicitacao, acao: AcaoDetalhe): void {
    if (acao === 'comparar') this.comparando.set(s);
    else if (acao === 'cancelar' || acao === 'pedir') {
      this.motivo.set('');
      this.acaoMotivo.set(acao);
    } else if (acao === 'puxar' || acao === 'reabrir') this.executarSimples(s, acao);
  }

  protected atualizarNaoLidas(id: number, quantidade: number): void {
    this.naoLidas.update(mapa => new Map(mapa).set(id, quantidade));
  }

  private async carregarNaoLidas(): Promise<void> {
    try {
      const lista = await this.servico.naoLidas();
      this.naoLidas.set(new Map(lista.map(n => [n.idSolicitacao, n.quantidade])));
    } catch {}
  }

  protected async carregar(): Promise<void> {
    this.carregando.set(true);
    try {
      this.recebidas.set(await this.servico.listar('', true));
      this.carregarNaoLidas();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected trocarModo(modo: 'lista' | 'quadro'): void {
    this.modo.set(modo);
    this.esconderPrevia();
    try {
      localStorage.setItem(CHAVE_MODO, modo);
    } catch {}
  }

  protected mostrarPrevia(evento: MouseEvent, s: SolicitacaoResumo): void {
    if (performance.now() < this.rolandoAte) return;
    clearTimeout(this.esperaPrevia);
    const linha = evento.currentTarget as HTMLElement;
    this.esperaPrevia = setTimeout(() => {
      this.esperaPrevia = undefined;
      if (!linha.matches(':hover')) return;
      const celula = (linha.querySelector('.sol-c-titulo') as HTMLElement | null) ?? linha;
      const caixa = caixaSemZoom(celula);
      const tela = telaSemZoom();
      const acima = caixa.bottom + 250 > tela.altura;
      this.previa.set({
        s,
        x: Math.min(caixa.left + 12, tela.largura - 336),
        y: acima ? tela.altura - caixa.top + 6 : caixa.bottom + 6,
        acima,
      });
    }, 650);
  }

  protected esconderPrevia(): void {
    clearTimeout(this.esperaPrevia);
    this.esperaPrevia = undefined;
    if (this.previa()) this.previa.set(null);
  }

  protected mover(evento: { s: SolicitacaoResumo; destino: string }): void {
    if (evento.destino !== 'cancelada') return;
    this.motivo.set('');
    this.cancelando.set(evento.s);
    this.acaoMotivo.set('cancelar');
  }

  protected readonly dadosExportacao = (): Exportacao => ({
    nome: 'solicitacoes',
    titulo: this.tituloPagina(),
    cabecalhos: ['Número', 'Título', 'Departamento', 'Filial', 'Prioridade', 'Necessidade', 'Criada em', 'Situação'],
    linhas: this.base().map(s => [numeroSc(s.numero), s.titulo, s.departamento, s.filial, prioridades[s.prioridade],
      s.dataNecessidade?.slice(0, 10).split('-').reverse().join('/'), s.dataCriacao.slice(0, 10).split('-').reverse().join('/'), situacoesSolicitacao[s.situacao]?.rotulo ?? s.situacao]),
  });

  protected limparFiltros(): void {
    this.busca.set('');
    this.filtroEtapas.set([]);
    this.filtroDepartamentos.set([]);
    this.filtroPrioridades.set([]);
    this.periodo.set(null);
  }

  protected async abrir(id: number, aba: AbaDetalhe = 'resumo'): Promise<void> {
    this.esconderPrevia();
    try {
      this.abaDetalhe.set(aba);
      this.acaoMotivo.set(null);
      this.motivo.set('');
      const [solicitacao, historico] = await Promise.all([this.servico.obter(id), this.servico.historico(id)]);
      this.historico.set(historico);
      const comPropostas = ['S', 'E', 'A', 'O', 'X'].includes(solicitacao.situacao);
      const comRota = ['E', 'A', 'O', 'X'].includes(solicitacao.situacao);
      const [propostas, rota] = await Promise.all([
        comPropostas ? this.servico.propostas(id).catch(() => []) : Promise.resolve([]),
        comRota ? this.servico.rota(id).catch(() => []) : Promise.resolve([]),
      ]);
      this.propostasDetalhe.set(propostas);
      this.rotaDetalhe.set(rota);
      this.detalhe.set(solicitacao);
      this.router.navigate([], { queryParams: { sc: id }, queryParamsHandling: 'merge', replaceUrl: true });
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected rotuloAcao(acao: string): string {
    return rotuloHistorico(acao);
  }

  protected mostraDetalhe(acao: string): boolean {
    return historicoComDetalhe(acao);
  }

  protected async aposEscolha(): Promise<void> {
    const id = this.comparando()?.id;
    this.comparando.set(null);
    await this.carregar();
    if (id && this.detalhe()) await this.abrir(id);
  }

  protected async executarSimples(s: Solicitacao, acao: 'puxar' | 'reabrir'): Promise<void> {
    if (acao === 'puxar') {
      await this.executar(() => this.servico.puxarDeVolta(s.id), 'Solicitação retirada da aprovação');
    } else {
      await this.executar(() => this.servico.reabrir(s.id), 'Escolha reaberta');
    }
  }

  protected fecharMotivo(): void {
    this.acaoMotivo.set(null);
    this.cancelando.set(null);
  }

  protected async confirmarComMotivo(s: { id: number }): Promise<void> {
    const motivo = this.motivo().trim();
    if (!motivo) {
      this.avisos.info('Informe o motivo.');
      return;
    }
    if (this.acaoMotivo() === 'cancelar') {
      await this.executar(() => this.servico.cancelar(s.id, motivo), 'Solicitação cancelada');
    } else {
      await this.executar(() => this.servico.pedirCotacoes(s.id, motivo), 'Pedido de mais cotações enviado ao comprador');
    }
  }

  private async executar(acao: () => Promise<unknown>, mensagem: string): Promise<void> {
    try {
      await acao();
      this.avisos.sucesso(mensagem);
      this.fecharMotivo();
      const aberto = this.detalhe()?.id;
      await this.carregar();
      if (aberto) await this.abrir(aberto);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }
}
