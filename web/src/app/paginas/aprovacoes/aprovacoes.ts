import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AvisosService } from '../../core/avisos';
import { AuthService } from '../../core/auth';
import { AprovacaoGeral, AprovacaoPendente, Cotacao, EtapaAprovacao, Historico, Solicitacao } from '../../core/modelos';
import { Cabecalho } from '../../shared/cabecalho';
import { Dialogo } from '../../shared/dialogo';
import { Exportacao, Exportar } from '../../shared/exportar';
import { formatarMoeda, iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { Painel } from '../../shared/painel';
import { numeroOc, numeroSc } from '../../shared/situacoes';
import { historicoComDetalhe, prazoDe, prioridades, rotuloHistorico } from '../solicitacoes/apresentacao';
import { AcaoDetalhe, DecisaoPendente, DetalheSolicitacao } from '../solicitacoes/detalhe-solicitacao';
import { SolicitacoesService } from '../solicitacoes/solicitacoes.service';
import { AprovacoesService, RevisaoPendente } from './aprovacoes.service';
import { Carregando } from '../../shared/carregando';

const DIA = 86400000;

function opcoes(lista: AprovacaoPendente[], id: (a: AprovacaoPendente) => number, texto: (a: AprovacaoPendente) => string): OpcaoFiltro[] {
  const mapa = new Map(lista.map(a => [String(id(a)), texto(a)]));
  return [...mapa].map(([chave, valor]) => ({ id: chave, texto: valor })).sort((a, b) => a.texto.localeCompare(b.texto, 'pt-BR'));
}

@Component({
  selector: 'of-aprovacoes',
  imports: [Carregando, DatePipe, Cabecalho, Exportar, Icone, Abas, BarraFiltros, FiltroBusca, FiltroChip, FiltroOpcoes, LinhasQueCabem, Paginacao, Painel, DetalheSolicitacao, Dialogo],
  templateUrl: './aprovacoes.html',
  styleUrl: './aprovacoes.css',
})
export class Aprovacoes implements OnInit {
  private readonly servico = inject(AprovacoesService);
  private readonly solicitacoes = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly sc = input<string | undefined>();

  protected readonly numeroSc = numeroSc;
  protected readonly numeroOc = numeroOc;
  protected readonly moeda = formatarMoeda;
  protected readonly iniciais = iniciais;
  protected readonly resumo = resumoOpcoes;
  protected readonly prazoDe = prazoDe;
  protected readonly prioridades = prioridades;
  protected readonly rotuloAcaoFn = rotuloHistorico;
  protected readonly mostraDetalheFn = historicoComDetalhe;

  protected readonly lista = signal<AprovacaoPendente[]>([]);
  protected readonly geral = signal<AprovacaoGeral[]>([]);
  protected readonly podeGeral = computed(() => (this.auth.usuario()?.permissoes ?? []).some(p => p.idModulo === 16));
  protected readonly emGeral = computed(() => this.aba().startsWith('geral'));
  protected readonly fonte = computed<(AprovacaoPendente | AprovacaoGeral)[]>(() =>
    this.emGeral() ? this.geral().filter(g => g.decisao === this.aba().slice(-1)) : this.lista());
  protected readonly revisoes = signal<RevisaoPendente[]>([]);
  protected readonly revisaoAberta = signal<RevisaoPendente | null>(null);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly aba = signal('todas');
  protected readonly departamentos = signal<string[]>([]);
  protected readonly filiais = signal<string[]>([]);
  protected readonly solicitantes = signal<string[]>([]);

  protected readonly opcoesDepartamento = computed(() => opcoes(this.fonte(), a => a.idDepartamento, a => a.departamento));
  protected readonly opcoesFilial = computed(() => opcoes(this.fonte(), a => a.idFilial, a => a.filial));
  protected readonly opcoesSolicitante = computed(() => opcoes(this.fonte(), a => a.idSolicitante, a => a.solicitante));
  protected readonly temFiltro = computed(() => !!this.busca().trim() || this.departamentos().length > 0 || this.filiais().length > 0 || this.solicitantes().length > 0);

  protected readonly abas = computed<Aba[]>(() => {
    const lista = this.lista();
    const superior = lista.filter(a => a.comoSuperior).length;
    return [
      { id: 'todas', rotulo: 'Aguardando você', quantidade: lista.length },
      { id: 'minhas', rotulo: 'Escolhido como aprovador', quantidade: lista.length - superior },
      { id: 'superior', rotulo: 'Como superior', quantidade: superior, destaque: true },
      { id: 'revisoes', rotulo: 'Revisões de OC', quantidade: this.revisoes().length, destaque: true },
      ...(this.podeGeral() ? [
        { id: 'geral-P', rotulo: 'Todas em aprovação', quantidade: this.geral().filter(g => g.decisao === 'P').length },
        { id: 'geral-A', rotulo: 'Aprovadas', quantidade: this.geral().filter(g => g.decisao === 'A').length },
        { id: 'geral-R', rotulo: 'Reprovadas', quantidade: this.geral().filter(g => g.decisao === 'R').length },
      ] : []),
    ];
  });

  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    const aba = this.aba();
    const dentro = (marcados: string[], valor: number) => marcados.length === 0 || marcados.includes(String(valor));
    return this.fonte().filter(a =>
      (this.emGeral() || aba === 'todas' || a.comoSuperior === (aba === 'superior')) &&
      (!busca || [numeroSc(a.numero), a.titulo, a.solicitante, a.fornecedor, a.departamento].some(t => contem(t, busca))) &&
      dentro(this.departamentos(), a.idDepartamento) && dentro(this.filiais(), a.idFilial) && dentro(this.solicitantes(), a.idSolicitante));
  });
  protected readonly emRevisoes = computed(() => this.aba() === 'revisoes');
  protected readonly revisoesFiltradas = computed(() => {
    const busca = this.busca().trim();
    return this.revisoes().filter(r => !busca || [numeroOc(r.numero), r.titulo, r.solicitante, r.fornecedor, r.departamento].some(t => contem(t, busca)));
  });
  protected readonly totalLista = computed(() => (this.emRevisoes() ? this.revisoesFiltradas().length : this.filtrada().length));
  protected readonly totalFiltrado = computed(() =>
    this.emRevisoes() ? this.revisoesFiltradas().reduce((soma, r) => soma + r.valor, 0) : this.filtrada().reduce((soma, a) => soma + a.valor, 0));
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly paginaAtual = computed(() => pagina(this.filtrada(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));
  protected readonly paginaRevisoes = computed(() => pagina(this.revisoesFiltradas(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));
  protected readonly dadosExportacao = (): Exportacao => ({
    nome: 'aprovacoes',
    titulo: 'Aprovações aguardando decisão',
    cabecalhos: ['Solicitação', 'Título', 'Solicitante', 'Departamento', 'Filial', 'Fornecedor', 'Valor (R$)', 'Enviada em', 'Necessário até', 'Como superior de'],
    linhas: this.filtrada().map(a => [numeroSc(a.numero), a.titulo, a.solicitante, a.departamento, a.filial, a.fornecedor, a.valor,
      a.dataEnvioAprovacao.slice(0, 10).split('-').reverse().join('/'), a.dataNecessidade.slice(0, 10).split('-').reverse().join('/'), a.comoSuperior ? a.aprovador : '']),
  });

  protected readonly aberta = signal<AprovacaoPendente | null>(null);
  protected readonly detalhe = signal<Solicitacao | null>(null);
  protected readonly historico = signal<Historico[]>([]);
  protected readonly propostas = signal<Cotacao[]>([]);
  protected readonly rota = signal<EtapaAprovacao[]>([]);
  protected readonly decisao = computed<DecisaoPendente | null>(() => {
    const a = this.aberta();
    return a && !this.emGeral() ? { comoSuperior: a.comoSuperior, aprovador: a.aprovador, valor: a.valor, fornecedor: a.fornecedor } : null;
  });

  protected readonly decidindo = signal<'aprovar' | 'reprovar' | null>(null);
  protected readonly justificativa = signal('');
  protected readonly enviando = signal(false);
  protected readonly tentou = signal(false);

  async ngOnInit(): Promise<void> {
    await this.carregar();
    const sc = Number(this.sc());
    const pedida = this.lista().find(a => a.id === sc);
    if (pedida) await this.abrir(pedida);
  }

  protected decisaoDe(a: AprovacaoPendente | AprovacaoGeral): AprovacaoGeral | null {
    return 'decisao' in a ? a : null;
  }

  protected esperando(desde: string): string {
    const dias = Math.floor((Date.now() - new Date(desde).getTime()) / DIA);
    return dias <= 0 ? 'desde hoje' : `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  }

  protected trocarAba(aba: string): void {
    this.aba.set(aba);
    this.pagina.set(1);
  }

  protected limparFiltros(): void {
    this.busca.set('');
    this.departamentos.set([]);
    this.filiais.set([]);
    this.solicitantes.set([]);
  }

  protected linkDe(id: number): string {
    return `${location.origin}/aprovacoes?sc=${id}`;
  }

  protected async abrir(a: AprovacaoPendente): Promise<void> {
    try {
      const [solicitacao, historico, propostas, rota] = await Promise.all([
        this.solicitacoes.obter(a.id),
        this.solicitacoes.historico(a.id),
        this.solicitacoes.propostas(a.id).catch(() => []),
        this.solicitacoes.rota(a.id).catch(() => []),
      ]);
      this.historico.set(historico);
      this.propostas.set(propostas);
      this.rota.set(rota);
      this.aberta.set(a);
      this.detalhe.set(solicitacao);
      this.router.navigate([], { queryParams: { sc: a.id }, replaceUrl: true });
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected fechar(): void {
    this.detalhe.set(null);
    this.aberta.set(null);
    this.router.navigate([], { queryParams: { sc: null }, replaceUrl: true });
  }

  protected acaoDoCard(acao: AcaoDetalhe): void {
    if (acao === 'aprovar' || acao === 'reprovar') this.pedirDecisao(acao);
  }

  protected pedirDecisao(acao: 'aprovar' | 'reprovar', a: AprovacaoPendente | null = null): void {
    if (a) this.aberta.set(a);
    this.revisaoAberta.set(null);
    this.justificativa.set('');
    this.tentou.set(false);
    this.decidindo.set(acao);
  }

  protected pedirDecisaoRevisao(acao: 'aprovar' | 'reprovar', r: RevisaoPendente): void {
    this.aberta.set(null);
    this.revisaoAberta.set(r);
    this.justificativa.set('');
    this.tentou.set(false);
    this.decidindo.set(acao);
  }

  protected fecharDecisao(): void {
    this.decidindo.set(null);
    this.revisaoAberta.set(null);
  }

  protected async confirmar(): Promise<void> {
    if (this.revisaoAberta()) return this.confirmarRevisao();
    const a = this.aberta();
    const acao = this.decidindo();
    if (!a || !acao) return;
    const texto = this.justificativa().trim();
    this.tentou.set(true);
    if (acao === 'reprovar' && !texto) {
      this.avisos.info('Escreva a justificativa da reprovação. Quem pediu vai ver o motivo.');
      return;
    }
    this.enviando.set(true);
    try {
      if (acao === 'aprovar') await this.servico.aprovar(a.id, texto || null);
      else await this.servico.reprovar(a.id, texto);
      this.avisos.sucesso(acao === 'aprovar'
        ? `${numeroSc(a.numero)} aprovada. Segue para o comprador emitir a ordem de compra.`
        : `${numeroSc(a.numero)} reprovada. ${a.solicitante.split(' ')[0]} recebe a justificativa.`);
      this.decidindo.set(null);
      this.fechar();
      await this.carregar();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  private async confirmarRevisao(): Promise<void> {
    const r = this.revisaoAberta();
    const acao = this.decidindo();
    if (!r || !acao) return;
    const texto = this.justificativa().trim();
    this.tentou.set(true);
    if (acao === 'reprovar' && !texto) {
      this.avisos.info('Escreva a justificativa da reprovação. O comprador vai ver o motivo.');
      return;
    }
    this.enviando.set(true);
    try {
      await this.servico.decidirRevisao(r.idOrdem, acao === 'aprovar', texto || null);
      this.avisos.sucesso(acao === 'aprovar'
        ? `Revisão da ${numeroOc(r.numero)} aprovada. O novo total vale a partir de agora.`
        : `Revisão da ${numeroOc(r.numero)} reprovada. A OC volta às condições anteriores.`);
      this.fecharDecisao();
      await this.carregar();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  private async carregar(): Promise<void> {
    try {
      const [lista, revisoes, geral] = await Promise.all([
        this.servico.pendentes(), this.servico.revisoes(), this.podeGeral() ? this.servico.geral() : Promise.resolve([]),
      ]);
      this.lista.set(lista);
      this.revisoes.set(revisoes);
      this.servico.contagem.set(lista.length + revisoes.length);
      this.geral.set(geral);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }
}
