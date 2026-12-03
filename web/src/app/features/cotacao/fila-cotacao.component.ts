import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { Cotacao, EtapaAprovacao, Historico, Solicitacao, SolicitacaoResumo } from '../../core/modelos';
import { colunasDoFunil, historicoComDetalhe, prioridades, rotuloHistorico } from '../../paginas/solicitacoes/apresentacao';
import { AbaDetalhe, AcaoDetalhe, DetalheSolicitacao } from '../../paginas/solicitacoes/detalhe-solicitacao';
import { DestaqueLista, ListaSolicitacoes } from '../../paginas/solicitacoes/lista-solicitacoes';
import { NgTemplateOutlet } from '@angular/common';
import { QuadroSolicitacoes } from '../../paginas/solicitacoes/quadro-solicitacoes';
import { SolicitacoesService } from '../../paginas/solicitacoes/solicitacoes.service';
import { BuscaPessoa, Pessoa } from '../../shared/busca-pessoa';
import { Cabecalho } from '../../shared/cabecalho';
import { CampoData } from '../../shared/campo-data';
import { Dialogo } from '../../shared/dialogo';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { Icone } from '../../shared/icone';
import { Painel } from '../../shared/painel';
import { etapaDe, etapasSolicitacao, numeroSc } from '../../shared/situacoes';
import { CotacaoService } from './cotacao.service';
import { CotarSolicitacao } from './cotar-solicitacao';
import { Carregando } from '../../shared/carregando';

const CHAVE_MODO = 'omniflow.cotacao.modo';

function lerModo(): 'lista' | 'quadro' {
  try {
    return localStorage.getItem(CHAVE_MODO) === 'quadro' ? 'quadro' : 'lista';
  } catch {
    return 'lista';
  }
}

@Component({
  selector: 'of-fila-cotacao',
  standalone: true,
  imports: [Carregando, Cabecalho, FiltroBusca, BarraFiltros, FiltroChip, FiltroOpcoes, Icone, CotarSolicitacao, Dialogo, CampoData, FormsModule, QuadroSolicitacoes, ListaSolicitacoes, NgTemplateOutlet, Painel, DetalheSolicitacao, BuscaPessoa],
  templateUrl: './fila-cotacao.component.html',
  styleUrl: './fila-cotacao.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilaCotacaoComponent implements OnInit {
  private readonly cotacaoService = inject(CotacaoService);
  private readonly solicitacoes = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly sc = input<string>();
  protected readonly numeroSc = numeroSc;
  protected readonly prioridades = prioridades;
  protected readonly eu = computed(() => this.auth.usuario()?.id ?? 0);
  protected readonly podeDevolver = computed(() => this.auth.temFuncao(1) && !!this.auth.usuario());
  protected readonly podeRedistribuir = computed(() => this.auth.temFuncao(2) && !!this.auth.usuario());
  private readonly todas = signal<SolicitacaoResumo[]>([]);
  protected readonly carregando = signal(false);
  protected readonly busca = signal('');
  protected readonly resumo = resumoOpcoes;
  protected readonly filtroEtapas = signal<string[]>([]);
  protected readonly opcoesEtapa: OpcaoFiltro[] = etapasSolicitacao.map(e => ({ id: e.id, texto: e.rotulo }));
  protected readonly escopo = signal<'minhas' | 'filial'>('filial');
  protected readonly modo = signal(lerModo());
  protected readonly naoLidas = signal(new Map<number, number>());

  protected readonly visiveis = computed(() => {
    const busca = this.busca().trim();
    return this.todas().filter(s =>
      s.situacao !== 'R' &&
      (this.escopo() === 'filial' || s.idComprador === this.eu() || s.situacao === 'C') &&
      (this.filtroEtapas().length === 0 || this.filtroEtapas().includes(etapaDe(s))) &&
      (!busca || numeroSc(s.numero).includes(busca.toUpperCase()) || [s.titulo, s.departamento, s.solicitante].some(t => contem(t, busca))));
  });
  protected readonly colunas = computed(() => colunasDoFunil(this.visiveis()));
  protected readonly acaoCard = (s: SolicitacaoResumo) =>
    s.situacao === 'C' ? 'Assumir' : s.situacao === 'Q' && s.idComprador === this.eu() ? 'Cotar' : s.situacao === 'A' && s.idComprador === this.eu() ? 'Emitir OC' : '';
  protected readonly podeSoltar = (s: SolicitacaoResumo, destino: string) =>
    (s.situacao === 'C' && destino === 'cotacao') ||
    (s.situacao === 'Q' && destino === 'solicitada' && s.idComprador === this.eu() && this.podeDevolver()) ||
    (s.situacao === 'A' && destino === 'pedido' && s.idComprador === this.eu());

  protected readonly cotando = signal(0);
  protected readonly emitindo = signal<SolicitacaoResumo | null>(null);
  protected readonly previsao = signal('');
  protected readonly observacao = signal('');
  protected readonly devolvendo = signal<SolicitacaoResumo | null>(null);
  protected readonly motivo = signal('');
  protected readonly ocupado = signal(false);

  protected readonly detalhe = signal<Solicitacao | null>(null);
  protected readonly abaDetalhe = signal<AbaDetalhe>('resumo');
  protected readonly historico = signal<Historico[]>([]);
  protected readonly propostasDetalhe = signal<Cotacao[]>([]);
  protected readonly rotaDetalhe = signal<EtapaAprovacao[]>([]);
  protected readonly rotuloAcaoFn = rotuloHistorico;
  protected readonly mostraDetalheFn = historicoComDetalhe;

  protected readonly redistribuindo = signal(false);
  protected readonly compradores = signal<{ id: number; nome: string; filiais: number[] }[]>([]);
  protected readonly marcadas = signal<number[]>([]);
  protected readonly destino = signal<number | null>(null);
  protected readonly redistribuiveis = computed(() => this.todas().filter(s => s.situacao === 'C' || s.situacao === 'Q'));
  protected readonly opcoesDestino = computed<Pessoa[]>(() => {
    const filiais = new Set(this.todas().filter(s => this.marcadas().includes(s.id)).map(s => s.idFilial));
    return this.compradores()
      .filter(c => [...filiais].every(f => c.filiais.includes(f)))
      .map(c => ({ id: c.id, nome: c.nome, detalhe: c.id === this.eu() ? 'Você' : null }));
  });

  async ngOnInit(): Promise<void> {
    await this.carregar();
    const sc = Number(this.sc());
    if (sc) await this.abrir(sc);
  }

  protected async carregar(): Promise<void> {
    this.carregando.set(true);
    try {
      const [lista, naoLidas] = await Promise.all([this.solicitacoes.listar('', true), this.solicitacoes.naoLidas().catch(() => [])]);
      this.todas.set(lista);
      this.naoLidas.set(new Map(naoLidas.map(n => [n.idSolicitacao, n.quantidade])));
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected trocarModo(modo: 'lista' | 'quadro'): void {
    this.modo.set(modo);
    try {
      localStorage.setItem(CHAVE_MODO, modo);
    } catch {}
  }

  protected async abrir(id: number, aba: AbaDetalhe = 'resumo'): Promise<void> {
    try {
      this.abaDetalhe.set(aba);
      const [solicitacao, historico] = await Promise.all([this.solicitacoes.obter(id), this.solicitacoes.historico(id)]);
      const comPropostas = ['S', 'E', 'A', 'O', 'X'].includes(solicitacao.situacao);
      const comRota = ['E', 'A', 'O', 'X'].includes(solicitacao.situacao);
      const [propostas, rota] = await Promise.all([
        comPropostas ? this.solicitacoes.propostas(id).catch(() => []) : Promise.resolve([]),
        comRota ? this.solicitacoes.rota(id).catch(() => []) : Promise.resolve([]),
      ]);
      this.historico.set(historico);
      this.propostasDetalhe.set(propostas);
      this.rotaDetalhe.set(rota);
      this.detalhe.set(solicitacao);
      this.router.navigate([], { queryParams: { sc: id }, queryParamsHandling: 'merge', replaceUrl: true });
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected fecharDetalhe(): void {
    this.detalhe.set(null);
    this.router.navigate([], { queryParams: { sc: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected linkDe(id: number): string {
    return `${location.origin}/cotacoes?sc=${id}`;
  }

  protected readonly destaque: DestaqueLista = { rotulo: 'Sua ação', filtro: s => !!this.acaoCard(s) };

  protected agir(s: SolicitacaoResumo): void {
    if (s.situacao === 'C') this.assumir(s);
    else if (s.situacao === 'Q') this.cotando.set(s.id);
    else if (s.situacao === 'A') this.abrirEmissao(s);
  }

  protected abrirDoCard(evento: { id: number; aba: AbaDetalhe }): void {
    this.abrir(evento.id, evento.aba);
  }

  protected acaoDetalhe(s: Solicitacao, acao: AcaoDetalhe): void {
    const resumo = this.todas().find(t => t.id === s.id);
    if (!resumo) return;
    if (acao === 'assumir') this.assumir(resumo);
    else if (acao === 'cotar') this.cotando.set(s.id);
    else if (acao === 'devolver') this.pedirDevolucao(resumo);
    else if (acao === 'emitir') this.abrirEmissao(resumo);
  }

  protected mover(evento: { s: SolicitacaoResumo; destino: string }): void {
    if (evento.destino === 'cotacao') this.assumir(evento.s);
    else if (evento.destino === 'solicitada') this.pedirDevolucao(evento.s);
    else if (evento.destino === 'pedido') this.abrirEmissao(evento.s);
  }

  protected async assumir(s: SolicitacaoResumo): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.cotacaoService.assumir(s.id);
      this.avisos.sucesso(`${numeroSc(s.numero)} está em cotação com você`);
      await this.recarregarAberto(s.id);
      this.cotando.set(s.id);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected pedirDevolucao(s: SolicitacaoResumo): void {
    this.motivo.set('');
    this.devolvendo.set(s);
  }

  protected async confirmarDevolucao(): Promise<void> {
    const s = this.devolvendo();
    if (!s || this.ocupado() || !this.motivo().trim()) return;
    this.ocupado.set(true);
    try {
      await this.cotacaoService.devolver(s.id, this.motivo().trim());
      this.devolvendo.set(null);
      this.avisos.sucesso(`${numeroSc(s.numero)} voltou para a fila`);
      await this.recarregarAberto(s.id);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected abrirEmissao(s: SolicitacaoResumo): void {
    this.previsao.set('');
    this.observacao.set('');
    this.emitindo.set(s);
  }

  protected async emitir(): Promise<void> {
    const s = this.emitindo();
    if (!s || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const oc = await this.cotacaoService.emitirOc(s.id, this.previsao() || null, this.observacao().trim() || null);
      this.emitindo.set(null);
      this.avisos.sucesso(`OC emitida para ${numeroSc(s.numero)}`);
      await this.router.navigateByUrl(`/ordens/${oc.id}`);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async fecharCotacao(): Promise<void> {
    const id = this.cotando();
    this.cotando.set(0);
    await this.recarregarAberto(id);
  }

  protected async abrirRedistribuicao(): Promise<void> {
    this.marcadas.set([]);
    this.destino.set(null);
    this.redistribuindo.set(true);
    try {
      this.compradores.set(await this.cotacaoService.compradores());
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected marcar(id: number, marcado: boolean): void {
    this.marcadas.update(lista => (marcado ? [...lista, id] : lista.filter(i => i !== id)));
    if (this.destino() && !this.opcoesDestino().some(c => c.id === this.destino())) this.destino.set(null);
  }

  protected async redistribuir(): Promise<void> {
    const destino = this.destino();
    if (!destino || !this.marcadas().length || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.cotacaoService.redistribuir(this.marcadas(), destino);
      const nome = this.compradores().find(c => c.id === destino)?.nome ?? 'o comprador';
      this.avisos.sucesso(`${this.marcadas().length} ${this.marcadas().length === 1 ? 'solicitação passou' : 'solicitações passaram'} para ${nome}`);
      this.redistribuindo.set(false);
      await this.carregar();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  private async recarregarAberto(id: number): Promise<void> {
    await this.carregar();
    if (this.detalhe()?.id === id) await this.abrir(id, this.abaDetalhe());
  }
}
