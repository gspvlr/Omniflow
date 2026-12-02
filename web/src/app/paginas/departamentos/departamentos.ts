import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Departamento } from '../../core/modelos';
import { comoPessoa, PessoasService } from '../../core/pessoas';
import { BuscaPessoa, Pessoa } from '../../shared/busca-pessoa';
import { Cabecalho } from '../../shared/cabecalho';
import { Dialogo } from '../../shared/dialogo';
import { Exportacao, Exportar } from '../../shared/exportar';
import { formatarDecimal, formatarMoeda, iniciais, lerDecimal } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { DepartamentosService } from './departamentos.service';
import { Carregando } from '../../shared/carregando';

const SEM = 'sem';

@Component({
  selector: 'of-departamentos',
  imports: [Carregando, ReactiveFormsModule, DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes, BarraFiltros, Cabecalho, Exportar, Icone, LinhasQueCabem, Paginacao, Abas, BuscaPessoa],
  templateUrl: './departamentos.html',
  styleUrl: './departamentos.css',
})
export class Departamentos implements OnInit {
  private readonly servico = inject(DepartamentosService);
  private readonly pessoasServico = inject(PessoasService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly resumo = resumoOpcoes;
  protected readonly moeda = formatarMoeda;
  protected readonly iniciais = iniciais;

  protected readonly lista = signal<Departamento[]>([]);
  protected readonly pessoas = signal<Pessoa[]>([]);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly aba = signal('ativos');
  protected readonly responsaveis = signal<string[]>([]);
  protected readonly orcamentos = signal<string[]>([]);
  protected readonly opcoesOrcamento: OpcaoFiltro[] = [{ id: 'com', texto: 'Com orçamento' }, { id: SEM, texto: 'Sem orçamento' }];

  protected readonly abas = computed<Aba[]>(() => {
    const lista = this.lista();
    const ativos = lista.filter(d => d.ativo).length;
    return [
      { id: 'ativos', rotulo: 'Ativos', quantidade: ativos },
      { id: 'inativos', rotulo: 'Inativos', quantidade: lista.length - ativos },
      { id: 'todos', rotulo: 'Todos', quantidade: lista.length },
    ];
  });

  protected readonly opcoesResponsavel = computed<OpcaoFiltro[]>(() => {
    const vistos = new Map<string, string>();
    for (const d of this.lista()) if (d.idResponsavel && d.responsavel) vistos.set(String(d.idResponsavel), d.responsavel);
    return [...[...vistos].map(([id, texto]) => ({ id, texto })).sort((a, b) => a.texto.localeCompare(b.texto, 'pt-BR')), { id: SEM, texto: 'Sem responsável' }];
  });

  protected readonly temFiltro = computed(() => !!this.busca().trim() || this.responsaveis().length > 0 || this.orcamentos().length > 0);

  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    const aba = this.aba();
    const responsaveis = this.responsaveis();
    const orcamentos = this.orcamentos();
    return this.lista().filter(d =>
      (aba === 'todos' || d.ativo === (aba === 'ativos')) &&
      (!busca || [d.nome, d.sigla, d.centroCusto, d.responsavel].some(t => contem(t, busca))) &&
      (responsaveis.length === 0 || responsaveis.includes(d.idResponsavel ? String(d.idResponsavel) : SEM)) &&
      (orcamentos.length === 0 || orcamentos.includes(d.orcamentoMensal ? 'com' : SEM)));
  });
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly paginaAtual = computed(() => pagina(this.filtrada(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));
  protected readonly dadosExportacao = (): Exportacao => ({
    nome: 'departamentos',
    titulo: 'Departamentos',
    cabecalhos: ['Departamento', 'Sigla', 'Centro de custo', 'Responsável', 'Pessoas', 'Orçamento mensal (R$)', 'Criado em', 'Situação'],
    linhas: this.filtrada().map(d => [d.nome, d.sigla, d.centroCusto, d.responsavel, d.pessoas, d.orcamentoMensal, d.dataCriacao.slice(0, 10).split('-').reverse().join('/'), d.ativo ? 'Ativo' : 'Inativo']),
  });

  protected readonly dialogoAberto = signal(false);
  protected readonly editando = signal<Departamento | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});
  protected readonly idResponsavel = signal<number | null>(null);

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(100)]],
    sigla: ['', Validators.maxLength(10)],
    centroCusto: ['', Validators.maxLength(30)],
    orcamento: [''],
  });

  async ngOnInit(): Promise<void> {
    this.pessoasServico.listar().then(lista => this.pessoas.set(lista.map(comoPessoa))).catch(() => {});
    try {
      this.lista.set(await this.servico.listar());
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected trocarAba(aba: string): void {
    this.aba.set(aba);
    this.pagina.set(1);
  }

  protected limparFiltros(): void {
    this.busca.set('');
    this.responsaveis.set([]);
    this.orcamentos.set([]);
  }

  protected novo(): void {
    this.editando.set(null);
    this.erros.set({});
    this.idResponsavel.set(null);
    this.form.reset({ nome: '', sigla: '', centroCusto: '', orcamento: '' });
    this.dialogoAberto.set(true);
  }

  protected abrir(d: Departamento): void {
    this.editando.set(d);
    this.erros.set({});
    this.idResponsavel.set(d.idResponsavel);
    this.form.reset({ nome: d.nome, sigla: d.sigla ?? '', centroCusto: d.centroCusto ?? '', orcamento: formatarDecimal(d.orcamentoMensal) });
    this.dialogoAberto.set(true);
  }

  protected maiusculas(): void {
    const controle = this.form.controls.sigla;
    controle.setValue(controle.value.toUpperCase().replace(/\s/g, ''), { emitEvent: false });
  }

  protected formatarOrcamento(): void {
    const valor = lerDecimal(this.form.controls.orcamento.value);
    if (valor !== null && !Number.isNaN(valor)) this.form.controls.orcamento.setValue(formatarDecimal(valor));
  }

  protected async salvar(): Promise<void> {
    const orcamento = lerDecimal(this.form.controls.orcamento.value);
    if (this.form.invalid || Number.isNaN(orcamento) || (orcamento ?? 0) < 0) {
      this.form.markAllAsTouched();
      if (Number.isNaN(orcamento) || (orcamento ?? 0) < 0) this.erros.set({ orcamentoMensal: 'Informe um valor como 15.000,00.' });
      this.avisos.info('Confira os campos destacados.');
      return;
    }
    this.salvando.set(true);
    this.erros.set({});
    try {
      const v = this.form.getRawValue();
      const dados = { nome: v.nome.trim(), sigla: v.sigla.trim() || null, centroCusto: v.centroCusto.trim() || null, idResponsavel: this.idResponsavel(), orcamentoMensal: orcamento };
      const atual = this.editando();
      if (atual) {
        await this.servico.editar(atual.id, dados);
        this.avisos.sucesso('Departamento atualizado');
      } else {
        await this.servico.criar(dados);
        this.avisos.sucesso('Departamento criado');
      }
      this.dialogoAberto.set(false);
      await this.recarregar();
    } catch (erro) {
      this.erros.set(errosPorCampo(erro));
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }

  protected async alterarSituacao(d: Departamento): Promise<void> {
    try {
      await this.servico.alterarSituacao(d.id, !d.ativo);
      this.avisos.sucesso(d.ativo ? 'Departamento inativado' : 'Departamento ativado');
      this.dialogoAberto.set(false);
      await this.recarregar();
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected erro(campo: string): string | undefined {
    return this.erros()[campo];
  }

  protected invalido(campo: keyof typeof this.form.controls): boolean {
    const controle = this.form.controls[campo];
    return (controle.touched && controle.invalid) || !!this.erro(campo);
  }

  private async recarregar(): Promise<void> {
    this.lista.set(await this.servico.listar());
  }
}
