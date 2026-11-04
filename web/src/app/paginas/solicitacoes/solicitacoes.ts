import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Historico, Opcao, Prioridade, Solicitacao, SolicitacaoDados, SolicitacaoResumo } from '../../core/modelos';
import { Dialogo } from '../../shared/dialogo';
import { contem, FiltroBusca, FiltroChip, FiltroOpcoes, FiltroPeriodo, noPeriodo, OpcaoFiltro, Periodo, resumoOpcoes } from '../../shared/filtros/filtros';
import { CompararPropostas } from './comparar-propostas';
import { numeroSc, SeloSituacao, situacoesSolicitacao } from '../../shared/situacoes';
import { SolicitacoesService } from './solicitacoes.service';

const MODULO_SOLICITACOES = 1;
const CANCELAVEIS = ['R', 'C', 'Q', 'S', 'X'];

export const prioridades: Record<Prioridade, string> = { BAIXA: 'Baixa', NORMAL: 'Normal', ALTA: 'Alta', URGENTE: 'Urgente' };

const rotulosHistorico: Record<string, string> = {
  CRIACAO: 'Criada',
  ALTERACAO: 'Editada',
  ENVIO: 'Enviada para cotação',
  ASSUMIDA: 'Comprador assumiu a cotação',
  DEVOLVIDA_FILA: 'Devolvida à fila de cotação',
  PROPOSTA_INCLUIDA: 'Proposta incluída',
  PROPOSTA_ALTERADA: 'Proposta alterada',
  PROPOSTA_EXCLUIDA: 'Proposta excluída',
  PROPOSTAS_ENVIADAS: 'Propostas enviadas para escolha',
  MAIS_COTACOES: 'Pedido de mais cotações',
  ENVIO_APROVACAO: 'Enviada para aprovação',
  APROVACAO: 'Aprovada',
  REPROVACAO: 'Reprovada',
  PUXADA_DE_VOLTA: 'Retirada da aprovação',
  REABERTA: 'Escolha reaberta',
  OC_EMITIDA: 'Ordem de compra emitida',
  CANCELAMENTO: 'Cancelada',
};

const acoesComDetalhe = ['DEVOLVIDA_FILA', 'MAIS_COTACOES', 'APROVACAO', 'REPROVACAO', 'OC_EMITIDA', 'CANCELAMENTO'];

@Component({
  selector: 'of-solicitacoes',
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe, Dialogo, SeloSituacao, CompararPropostas, FiltroBusca, FiltroChip, FiltroOpcoes, FiltroPeriodo],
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
  protected readonly opcoesSituacao: OpcaoFiltro[] = Object.entries(situacoesSolicitacao).map(([id, s]) => ({ id, texto: s.rotulo }));
  protected readonly opcoesPrioridade: OpcaoFiltro[] = Object.entries(prioridades).map(([id, texto]) => ({ id, texto }));

  protected readonly lista = signal<SolicitacaoResumo[]>([]);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly filtroSituacoes = signal<string[]>([]);
  protected readonly filtroPrioridades = signal<string[]>([]);
  protected readonly periodo = signal<Periodo | null>(null);
  protected readonly temFiltro = computed(() =>
    !!this.busca() || this.filtroSituacoes().length > 0 || this.filtroPrioridades().length > 0 || !!this.periodo());
  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    return this.lista().filter(s =>
      (!busca || numeroSc(s.numero).includes(busca.toUpperCase()) || String(s.numero) === busca || contem(s.titulo, busca) || contem(s.departamento, busca)) &&
      (this.filtroSituacoes().length === 0 || this.filtroSituacoes().includes(s.situacao)) &&
      (this.filtroPrioridades().length === 0 || this.filtroPrioridades().includes(s.prioridade)) &&
      noPeriodo(s.dataCriacao, this.periodo()));
  });
  protected readonly departamentos = signal<Opcao[]>([]);
  protected readonly filiais = computed(() => this.auth.filiaisDoModulo(MODULO_SOLICITACOES));

  protected readonly detalhe = signal<Solicitacao | null>(null);
  protected readonly historico = signal<Historico[]>([]);
  protected readonly acaoMotivo = signal<'cancelar' | 'pedir' | null>(null);
  protected readonly motivo = signal('');
  protected readonly comparando = signal<Solicitacao | null>(null);
  protected readonly formAberto = signal(false);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});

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

  async ngOnInit(): Promise<void> {
    this.departamentos.set(await this.servico.departamentos().catch(() => []));
    await this.carregar();
  }

  protected async carregar(): Promise<void> {
    this.carregando.set(true);
    try {
      this.lista.set(await this.servico.listar(''));
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected limparFiltros(): void {
    this.busca.set('');
    this.filtroSituacoes.set([]);
    this.filtroPrioridades.set([]);
    this.periodo.set(null);
  }

  protected async abrir(id: number): Promise<void> {
    try {
      this.acaoMotivo.set(null);
      this.motivo.set('');
      const [solicitacao, historico] = await Promise.all([this.servico.obter(id), this.servico.historico(id)]);
      this.historico.set(historico);
      this.detalhe.set(solicitacao);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected rotuloAcao(acao: string): string {
    return rotulosHistorico[acao] ?? acao;
  }

  protected mostraDetalhe(acao: string): boolean {
    return acoesComDetalhe.includes(acao);
  }

  protected async aposEscolha(): Promise<void> {
    this.comparando.set(null);
    this.detalhe.set(null);
    await this.carregar();
  }

  protected async executarSimples(s: Solicitacao, acao: 'puxar' | 'reabrir'): Promise<void> {
    if (acao === 'puxar') {
      await this.executar(() => this.servico.puxarDeVolta(s.id), 'Solicitação retirada da aprovação');
    } else {
      await this.executar(() => this.servico.reabrir(s.id), 'Escolha reaberta');
    }
  }

  protected podeCancelar(s: Solicitacao): boolean {
    return CANCELAVEIS.includes(s.situacao);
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

  protected adicionarItem(): void {
    this.itens.push(this.novoItem());
  }

  protected removerItem(indice: number): void {
    if (this.itens.length > 1) this.itens.removeAt(indice);
  }

  protected async salvar(enviarDepois: boolean): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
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
      this.erros.set(errosPorCampo(erro));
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
      this.detalhe.set(null);
      await this.carregar();
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  private prepararForm(dados: SolicitacaoDados): void {
    this.erros.set({});
    this.itens.clear();
    dados.itens.forEach(() => this.itens.push(this.novoItem()));
    this.form.reset({
      ...dados,
      justificativa: dados.justificativa ?? '',
      centroCusto: dados.centroCusto ?? '',
      itens: dados.itens.map(i => ({ ...i, especificacao: i.especificacao ?? '' })),
    });
    this.formAberto.set(true);
  }

  private dadosDoForm(): SolicitacaoDados {
    const valor = this.form.getRawValue();
    return {
      ...valor,
      justificativa: valor.justificativa.trim() || null,
      centroCusto: valor.centroCusto.trim() || null,
      itens: valor.itens.map(i => ({ ...i, especificacao: i.especificacao.trim() || null })),
    };
  }

  private novoItem() {
    return this.fb.group({
      descricao: ['', [Validators.required, Validators.maxLength(250)]],
      especificacao: [''],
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
