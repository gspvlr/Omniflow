import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, effect, ElementRef, inject, input, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { caixaSemZoom, telaSemZoom } from '../../core/aparencia';
import { AuthService } from '../../core/auth';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Cotacao, EtapaAprovacao, Historico, Opcao, Prioridade, Solicitacao, SolicitacaoDados, SolicitacaoResumo } from '../../core/modelos';
import { Cabecalho } from '../../shared/cabecalho';
import { CampoData } from '../../shared/campo-data';
import { Dialogo } from '../../shared/dialogo';
import { Icone } from '../../shared/icone';
import { Exportacao, Exportar } from '../../shared/exportar';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, FiltroPeriodo, noPeriodo, OpcaoFiltro, Periodo, resumoOpcoes } from '../../shared/filtros/filtros';
import { CompararPropostas } from './comparar-propostas';
import { historicoComDetalhe, prazoDe, prioridades, rotuloHistorico } from './apresentacao';
import { AbaDetalhe, AcaoDetalhe, DetalheSolicitacao } from './detalhe-solicitacao';
import { Previa, PreviaSolicitacao } from './previa-solicitacao';
import { QuadroSolicitacoes } from './quadro-solicitacoes';
import { SolicitacoesService } from './solicitacoes.service';
import { Painel } from '../../shared/painel';
import { numeroSc, SeloSituacao, situacoesSolicitacao } from '../../shared/situacoes';

const visoes: { id: string; rotulo: string; situacoes: string[] | null; destaque?: boolean }[] = [
  { id: 'decidir', rotulo: 'Para você decidir', situacoes: ['S'], destaque: true },
  { id: 'andamento', rotulo: 'Em andamento', situacoes: ['C', 'Q', 'E', 'A'] },
  { id: 'rascunhos', rotulo: 'Rascunhos', situacoes: ['R'] },
  { id: 'encerradas', rotulo: 'Encerradas', situacoes: ['O', 'X', 'K'] },
  { id: 'todas', rotulo: 'Todas', situacoes: null },
];
const CHAVE_MODO = 'omniflow.solicitacoes.modo';
const colunasQuadro = [
  { id: 'rascunho', rotulo: 'Rascunho', situacoes: ['R'], cor: '--tinta-2' },
  { id: 'cotacao', rotulo: 'Cotação', situacoes: ['C', 'Q'], cor: '--acao' },
  { id: 'escolha', rotulo: 'Escolha', situacoes: ['S'], cor: '--acao' },
  { id: 'aprovacao', rotulo: 'Aprovação', situacoes: ['E', 'X'], cor: '--lavanda-forte' },
  { id: 'ordem', rotulo: 'Ordem de compra', situacoes: ['A', 'O'], cor: '--sucesso' },
  { id: 'canceladas', rotulo: 'Canceladas', situacoes: ['K'], cor: '--erro' },
];

function lerModo(): 'lista' | 'quadro' {
  try {
    return localStorage.getItem(CHAVE_MODO) === 'quadro' ? 'quadro' : 'lista';
  } catch {
    return 'lista';
  }
}
const MODULO_SOLICITACOES = 1;
const LADO_FOTO = 1024;


@Component({
  selector: 'of-solicitacoes',
  imports: [ReactiveFormsModule, DatePipe, Dialogo, SeloSituacao, CompararPropostas, BarraFiltros, FiltroBusca, FiltroChip, FiltroOpcoes, FiltroPeriodo, Cabecalho, Icone, Abas, Paginacao, DetalheSolicitacao, Exportar, CampoData, Painel, LinhasQueCabem, QuadroSolicitacoes, PreviaSolicitacao],
  templateUrl: './solicitacoes.html',
  styleUrl: './solicitacoes.css',
})
export class Solicitacoes implements OnInit {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;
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
  protected readonly periodo = signal<Periodo | null>(null);
  readonly visao = input<string>();
  readonly sc = input<string>();
  protected readonly naoLidas = signal(new Map<number, number>());
  protected readonly modo = signal(lerModo());
  protected readonly abaDetalhe = signal<AbaDetalhe>('resumo');
  protected readonly linhasAuto = signal(0);
  protected readonly previa = signal<Previa | null>(null);
  protected readonly prazo = prazoDe;
  private esperaPrevia?: ReturnType<typeof setTimeout>;
  protected readonly quadro = computed(() =>
    colunasQuadro.map(c => ({ ...c, itens: this.base().filter(s => c.situacoes.includes(s.situacao)) })));
  protected readonly escolhida = signal<string | null>(null);
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly temFiltro = computed(() =>
    !!this.busca() || this.filtroDepartamentos().length > 0 || this.filtroPrioridades().length > 0 || !!this.periodo());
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
      noPeriodo(s.dataCriacao, this.periodo()));
  });
  protected readonly abas = computed<Aba[]>(() =>
    visoes.map(v => ({ id: v.id, rotulo: v.id === 'decidir' && this.escopo() === 'todas' ? 'Aguardando escolha' : v.rotulo, destaque: v.destaque, quantidade: this.base().filter(s => !v.situacoes || v.situacoes.includes(s.situacao)).length })));
  protected readonly aba = computed(() =>
    this.escolhida() ?? this.visao() ?? (this.lista().some(s => s.situacao === 'S') ? 'decidir' : 'todas'));
  protected readonly filtrada = computed(() => {
    const situacoes = visoes.find(v => v.id === this.aba())?.situacoes;
    return this.base().filter(s => !situacoes || situacoes.includes(s.situacao));
  });
  protected readonly paginaAtual = computed(() => pagina(this.filtrada(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));
  protected readonly departamentos = signal<Opcao[]>([]);
  protected readonly filiais = computed(() => this.auth.filiaisDoModulo(MODULO_SOLICITACOES));

  protected readonly detalhe = signal<Solicitacao | null>(null);
  protected readonly historico = signal<Historico[]>([]);
  protected readonly propostasDetalhe = signal<Cotacao[]>([]);
  protected readonly rotaDetalhe = signal<EtapaAprovacao[]>([]);
  protected readonly rotuloAcaoFn = (acao: string) => this.rotuloAcao(acao);
  protected readonly mostraDetalheFn = (acao: string) => this.mostraDetalhe(acao);
  protected readonly acaoMotivo = signal<'cancelar' | 'pedir' | null>(null);
  protected readonly motivo = signal('');
  protected readonly comparando = signal<Solicitacao | null>(null);
  protected readonly formAberto = signal(false);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});
  protected readonly etapasForm = [
    { n: 1, titulo: 'Identificação' },
    { n: 2, titulo: 'Itens' },
    { n: 3, titulo: 'Revisão' },
  ];
  protected readonly etapa = signal(1);
  protected readonly etapaMaxima = signal(1);
  protected readonly tentouEtapa = signal(false);
  private readonly camposAbertos = signal(new Map<AbstractControl, Set<string>>());
  private readonly versaoForm = signal(0);
  protected readonly pendencias = computed(() => {
    this.versaoForm();
    return this.pendenciasDa(this.etapa());
  });

  protected readonly form = this.fb.group({
    titulo: ['', [Validators.required, Validators.maxLength(150)]],
    justificativa: [''],
    idDepartamento: [0, Validators.min(1)],
    idFilial: [0, Validators.min(1)],
    centroCusto: [''],
    prioridade: ['NORMAL' as Prioridade],
    dataNecessidade: [''],
    itens: this.fb.array([this.novoItem()]),
  });

  get itens(): FormArray {
    return this.form.controls.itens;
  }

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
    this.departamentos.set(await this.servico.departamentos().catch(() => []));
    await this.carregar();
    const sc = Number(this.sc());
    if (sc) await this.abrir(sc);
  }

  protected linkDe(id: number): string {
    return `${location.origin}/solicitacoes?sc=${id}`;
  }

  protected fecharDetalhe(): void {
    this.detalhe.set(null);
    this.router.navigate([], { queryParams: { sc: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected acaoDetalhe(s: Solicitacao, acao: AcaoDetalhe): void {
    if (acao === 'enviar') this.enviar(s);
    else if (acao === 'editar') this.editar(s);
    else if (acao === 'comparar') this.comparando.set(s);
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

  protected trocarAba(id: string): void {
    this.escolhida.set(id);
    this.pagina.set(1);
  }

  protected readonly dadosExportacao = (): Exportacao => ({
    nome: `solicitacoes-${this.aba()}`,
    titulo: `${this.tituloPagina()} · ${this.abas().find(a => a.id === this.aba())?.rotulo ?? ''}`,
    cabecalhos: ['Número', 'Título', 'Departamento', 'Filial', 'Prioridade', 'Necessidade', 'Criada em', 'Situação'],
    linhas: (this.modo() === 'quadro' ? this.base() : this.filtrada()).map(s => [numeroSc(s.numero), s.titulo, s.departamento, s.filial, prioridades[s.prioridade],
      s.dataNecessidade?.slice(0, 10).split('-').reverse().join('/'), s.dataCriacao.slice(0, 10).split('-').reverse().join('/'), situacoesSolicitacao[s.situacao]?.rotulo ?? s.situacao]),
  });

  protected limparFiltros(): void {
    this.busca.set('');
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

  protected novo(): void {
    this.editandoId.set(null);
    const usuario = this.auth.usuario();
    const filial = this.filiais().find(f => f.id === usuario?.idFilial) ?? this.filiais()[0];
    this.prepararForm({
      titulo: '',
      justificativa: null,
      idDepartamento: usuario?.idDepartamento ?? 0,
      idFilial: filial?.id ?? 0,
      centroCusto: null,
      prioridade: 'NORMAL',
      dataNecessidade: this.diasAFrente(7),
      itens: [{ descricao: '', especificacao: null, quantidade: 1, unidade: 'UN' }],
    });
  }

  protected editar(s: Solicitacao): void {
    this.editandoId.set(s.id);
    this.detalhe.set(null);
    this.prepararForm({ ...s, dataNecessidade: s.dataNecessidade.slice(0, 10) });
  }

  protected continuar(): void {
    this.versaoForm.update(v => v + 1);
    if (this.pendenciasDa(this.etapa()).length) {
      this.tentouEtapa.set(true);
      return;
    }
    this.tentouEtapa.set(false);
    this.etapa.update(e => Math.min(e + 1, 3));
    this.etapaMaxima.update(m => Math.max(m, this.etapa()));
  }

  protected voltar(): void {
    this.tentouEtapa.set(false);
    this.etapa.update(e => Math.max(e - 1, 1));
  }

  protected irPara(n: number): void {
    if (n > this.etapaMaxima()) return;
    this.tentouEtapa.set(false);
    this.etapa.set(n);
  }

  protected nomeDepartamento(id: number): string {
    return this.departamentos().find(d => d.id === id)?.nome ?? '—';
  }

  protected nomeFilial(id: number): string {
    return this.filiais().find(f => f.id === id)?.nome ?? '—';
  }

  private pendenciasDa(etapa: number): string[] {
    const c = this.form.controls;
    if (etapa === 1) {
      return [
        !c.titulo.value.trim() ? 'Título' : '',
        !c.dataNecessidade.value ? 'Data de necessidade' : '',
        !c.idDepartamento.value ? 'Departamento' : '',
        !c.idFilial.value ? 'Filial' : '',
      ].filter(Boolean);
    }
    if (etapa === 2) {
      return this.itens.controls.flatMap((item, i) => [
        !String(item.get('descricao')?.value ?? '').trim() ? `Descrição do item ${i + 1}` : '',
        !(Number(item.get('quantidade')?.value) > 0) ? `Quantidade do item ${i + 1}` : '',
      ]).filter(Boolean);
    }
    return [];
  }

  protected adicionarItem(): void {
    this.itens.push(this.novoItem());
  }

  protected removerItem(indice: number): void {
    if (this.itens.length > 1) this.itens.removeAt(indice);
  }

  protected async salvar(enviarDepois: boolean): Promise<void> {
    const etapaComFalta = [1, 2].find(e => this.pendenciasDa(e).length);
    if (etapaComFalta) {
      this.etapa.set(etapaComFalta);
      this.tentouEtapa.set(true);
      this.versaoForm.update(v => v + 1);
      return;
    }
    this.salvando.set(true);
    this.erros.set({});
    try {
      const dados = this.dadosDoForm();
      let id = this.editandoId();
      if (id) {
        await this.servico.editar(id, dados);
      } else {
        id = (await this.servico.criar(dados)).id;
      }
      if (enviarDepois) await this.servico.enviar(id);
      this.avisos.sucesso(enviarDepois ? 'Solicitação enviada para cotação' : 'Rascunho salvo');
      this.formAberto.set(false);
      await this.carregar();
    } catch (erro) {
      const erros = errosPorCampo(erro);
      this.erros.set(erros);
      const chaves = Object.keys(erros);
      if (chaves.some(c => !c.startsWith('itens'))) this.etapa.set(1);
      else if (chaves.length) this.etapa.set(2);
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }

  protected async enviar(s: Solicitacao): Promise<void> {
    await this.executar(() => this.servico.enviar(s.id), 'Solicitação enviada para cotação');
  }

  protected async confirmarComMotivo(s: Solicitacao): Promise<void> {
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

  protected erro(campo: string): string | undefined {
    return this.erros()[campo];
  }

  private async executar(acao: () => Promise<unknown>, mensagem: string): Promise<void> {
    try {
      await acao();
      this.avisos.sucesso(mensagem);
      this.acaoMotivo.set(null);
      const aberto = this.detalhe()?.id;
      await this.carregar();
      if (aberto) await this.abrir(aberto);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  private prepararForm(dados: SolicitacaoDados): void {
    this.etapa.set(1);
    this.etapaMaxima.set(this.editandoId() ? 3 : 1);
    this.tentouEtapa.set(false);
    this.erros.set({});
    this.camposAbertos.set(new Map());
    this.itens.clear();
    dados.itens.forEach(() => this.itens.push(this.novoItem()));
    this.form.reset({
      ...dados,
      justificativa: dados.justificativa ?? '',
      centroCusto: dados.centroCusto ?? '',
      itens: dados.itens.map(i => ({ ...i, especificacao: i.especificacao ?? '', link: i.link ?? '', imagem: i.imagem ?? '' })),
    });
    this.formAberto.set(true);
  }

  private dadosDoForm(): SolicitacaoDados {
    const valor = this.form.getRawValue();
    return {
      ...valor,
      justificativa: valor.justificativa.trim() || null,
      centroCusto: valor.centroCusto.trim() || null,
      itens: valor.itens.map(i => ({ ...i, especificacao: i.especificacao.trim() || null, link: i.link.trim() || null, imagem: i.imagem || null })),
    };
  }

  protected referencias(item: AbstractControl): { especificacao: boolean; link: boolean; imagem: boolean } {
    const abertos = this.camposAbertos();
    return {
      especificacao: !!item.get('especificacao')?.value || abertos.has(item) && abertos.get(item)!.has('especificacao'),
      link: !!item.get('link')?.value || abertos.has(item) && abertos.get(item)!.has('link'),
      imagem: !!item.get('imagem')?.value,
    };
  }

  protected mostrarCampo(item: AbstractControl, campo: string): void {
    this.camposAbertos.update(m => new Map(m).set(item, new Set([...(m.get(item) ?? []), campo])));
  }

  protected async escolherFoto(item: AbstractControl, evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const arquivo = entrada.files?.[0];
    entrada.value = '';
    if (!arquivo) return;
    if (arquivo.size > 15 * 1024 * 1024) {
      this.avisos.info('Escolha uma imagem de até 15 MB.');
      return;
    }
    try {
      const bitmap = await createImageBitmap(arquivo);
      const escala = Math.min(1, LADO_FOTO / Math.max(bitmap.width, bitmap.height));
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * escala), height: Math.round(bitmap.height * escala) });
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      item.get('imagem')!.setValue(canvas.toDataURL('image/jpeg', 0.82));
    } catch {
      this.avisos.info('Não foi possível ler essa imagem. Tente JPEG, PNG ou WebP.');
    }
  }

  private novoItem() {
    return this.fb.group({
      descricao: ['', [Validators.required, Validators.maxLength(250)]],
      especificacao: [''],
      link: [''],
      imagem: [''],
      quantidade: [1, [Validators.required, Validators.min(0.0001)]],
      unidade: ['UN', [Validators.required, Validators.maxLength(10)]],
    });
  }

  private diasAFrente(dias: number): string {
    const data = new Date();
    data.setDate(data.getDate() + dias);
    return data.toLocaleDateString('sv-SE');
  }
}
