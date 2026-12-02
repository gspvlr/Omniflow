import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Fornecedor, FornecedorDados } from '../../core/modelos';
import { Cabecalho } from '../../shared/cabecalho';
import { CamposEndereco, enderecoDoGrupo, grupoEndereco, linhaEndereco, preencherGrupo } from '../../shared/campos-endereco';
import { Dialogo } from '../../shared/dialogo';
import { Exportacao, Exportar } from '../../shared/exportar';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { digitos, formatarDocumento, formatarTelefone } from '../../shared/formatos';
import { FornecedoresService } from './fornecedores.service';
import { Carregando } from '../../shared/carregando';

const CATEGORIAS = ['Informática', 'Material de escritório', 'Mobiliário', 'Manutenção predial', 'Limpeza e higiene', 'EPI e segurança', 'Serviços', 'Logística e frete'];
const CONDICOES = ['À vista', '15 dias', '30 dias', '30/60 dias', '30/60/90 dias', '28/56/84 dias'];
const SEM = 'sem';

@Component({
  selector: 'of-fornecedores',
  imports: [Carregando, ReactiveFormsModule, DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes, BarraFiltros, Cabecalho, Exportar, Icone, LinhasQueCabem, Paginacao, Abas, CamposEndereco],
  templateUrl: './fornecedores.html',
  styleUrl: './fornecedores.css',
})
export class Fornecedores implements OnInit {
  private readonly servico = inject(FornecedoresService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly formatarDocumento = formatarDocumento;
  protected readonly formatarTelefone = formatarTelefone;
  protected readonly linhaEndereco = linhaEndereco;
  protected readonly resumo = resumoOpcoes;

  protected readonly lista = signal<Fornecedor[]>([]);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly aba = signal('ativos');
  protected readonly categorias = signal<string[]>([]);
  protected readonly tipos = signal<string[]>([]);
  protected readonly ufs = signal<string[]>([]);
  protected readonly condicoes = signal<string[]>([]);
  protected readonly opcoesTipo: OpcaoFiltro[] = [{ id: 'pj', texto: 'Empresa (CNPJ)' }, { id: 'pf', texto: 'Pessoa (CPF)' }];

  protected readonly abas = computed<Aba[]>(() => {
    const lista = this.lista();
    const ativos = lista.filter(f => f.ativo).length;
    return [
      { id: 'ativos', rotulo: 'Ativos', quantidade: ativos },
      { id: 'inativos', rotulo: 'Inativos', quantidade: lista.length - ativos },
      { id: 'todos', rotulo: 'Todos', quantidade: lista.length },
    ];
  });
  protected readonly opcoesCategoria = computed(() => this.opcoesDe(f => f.categoria, 'Sem categoria'));
  protected readonly opcoesUf = computed(() => this.opcoesDe(f => f.uf, 'Sem UF'));
  protected readonly opcoesCondicao = computed(() => this.opcoesDe(f => f.condicaoPagamento, 'Não informada'));
  protected readonly sugestoesCategoria = computed(() => [...new Set([...CATEGORIAS, ...this.lista().map(f => f.categoria).filter((c): c is string => !!c)])]);
  protected readonly sugestoesCondicao = CONDICOES;

  protected readonly temFiltro = computed(() =>
    !!this.busca().trim() || this.categorias().length > 0 || this.tipos().length > 0 || this.ufs().length > 0 || this.condicoes().length > 0);

  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    const buscaDigitos = digitos(busca);
    const aba = this.aba();
    const dentro = (marcados: string[], valor: string | null) => marcados.length === 0 || marcados.includes(valor || SEM);
    return this.lista().filter(f =>
      (aba === 'todos' || f.ativo === (aba === 'ativos')) &&
      (!busca || [f.razaoSocial, f.nomeFantasia, f.contato, f.categoria, f.cidade].some(t => contem(t, busca)) ||
        (buscaDigitos.length >= 3 && f.documento.includes(buscaDigitos))) &&
      dentro(this.categorias(), f.categoria) && dentro(this.ufs(), f.uf) && dentro(this.condicoes(), f.condicaoPagamento) &&
      (this.tipos().length === 0 || this.tipos().includes(f.documento.length === 11 ? 'pf' : 'pj')));
  });
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly paginaAtual = computed(() => pagina(this.filtrada(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));
  protected readonly dadosExportacao = (): Exportacao => ({
    nome: 'fornecedores',
    titulo: 'Fornecedores',
    cabecalhos: ['Razão social', 'Nome fantasia', 'CPF/CNPJ', 'IE', 'Categoria', 'Condição de pagamento', 'Prazo de entrega (dias)', 'Contato', 'E-mail', 'Telefone', 'Cidade', 'UF', 'Situação'],
    linhas: this.filtrada().map(f => [f.razaoSocial, f.nomeFantasia, formatarDocumento(f.documento), f.inscricaoEstadual, f.categoria, f.condicaoPagamento, f.prazoEntregaDias,
      f.contato, f.email, formatarTelefone(f.telefone), f.cidade, f.uf, f.ativo ? 'Ativo' : 'Inativo']),
  });

  protected readonly dialogoAberto = signal(false);
  protected readonly editando = signal<Fornecedor | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});

  protected readonly endereco = grupoEndereco();
  protected readonly form = this.fb.group({
    documento: ['', Validators.required],
    razaoSocial: ['', [Validators.required, Validators.maxLength(150)]],
    nomeFantasia: ['', Validators.maxLength(150)],
    inscricaoEstadual: ['', Validators.maxLength(20)],
    categoria: ['', Validators.maxLength(60)],
    condicaoPagamento: ['', Validators.maxLength(60)],
    prazoEntregaDias: ['', [Validators.min(0), Validators.max(365)]],
    contato: ['', Validators.maxLength(100)],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    telefone: [''],
    observacoes: ['', Validators.maxLength(500)],
    endereco: this.endereco,
  });

  async ngOnInit(): Promise<void> {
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
    this.categorias.set([]);
    this.tipos.set([]);
    this.ufs.set([]);
    this.condicoes.set([]);
  }

  protected novo(): void {
    this.editando.set(null);
    this.erros.set({});
    this.form.reset();
    preencherGrupo(this.endereco, null);
    this.dialogoAberto.set(true);
  }

  protected abrir(f: Fornecedor): void {
    this.editando.set(f);
    this.erros.set({});
    this.form.reset({
      documento: formatarDocumento(f.documento),
      razaoSocial: f.razaoSocial,
      nomeFantasia: f.nomeFantasia ?? '',
      inscricaoEstadual: f.inscricaoEstadual ?? '',
      categoria: f.categoria ?? '',
      condicaoPagamento: f.condicaoPagamento ?? '',
      prazoEntregaDias: f.prazoEntregaDias === null ? '' : String(f.prazoEntregaDias),
      contato: f.contato ?? '',
      email: f.email ?? '',
      telefone: formatarTelefone(f.telefone),
      observacoes: f.observacoes ?? '',
    });
    preencherGrupo(this.endereco, f);
    this.dialogoAberto.set(true);
  }

  protected mascarar(campo: 'documento' | 'telefone', evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.form.controls[campo].setValue(campo === 'documento' ? formatarDocumento(valor) : formatarTelefone(valor));
  }

  protected previa(): FornecedorDados {
    return this.dadosDoForm();
  }

  protected async salvar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.avisos.info('Confira os campos destacados.');
      return;
    }
    this.salvando.set(true);
    this.erros.set({});
    try {
      const dados = this.dadosDoForm();
      const atual = this.editando();
      if (atual) {
        await this.servico.editar(atual.id, dados);
        this.avisos.sucesso('Fornecedor atualizado');
      } else {
        await this.servico.criar(dados);
        this.avisos.sucesso('Fornecedor criado');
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

  protected async alterarSituacao(f: Fornecedor): Promise<void> {
    try {
      await this.servico.alterarSituacao(f.id, !f.ativo);
      this.avisos.sucesso(f.ativo ? 'Fornecedor inativado' : 'Fornecedor ativado');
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

  private opcoesDe(valor: (f: Fornecedor) => string | null, vazio: string): OpcaoFiltro[] {
    const valores = this.lista().map(valor);
    const opcoes = [...new Set(valores.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(v => ({ id: v, texto: v }));
    return valores.some(v => !v) ? [...opcoes, { id: SEM, texto: vazio }] : opcoes;
  }

  private async recarregar(): Promise<void> {
    this.lista.set(await this.servico.listar());
  }

  private dadosDoForm(): FornecedorDados {
    const v = this.form.getRawValue();
    const bruto: unknown = v.prazoEntregaDias;
    const prazo = bruto === '' || bruto === null || bruto === undefined ? null : Number(bruto);
    return {
      documento: digitos(v.documento),
      razaoSocial: v.razaoSocial.trim(),
      nomeFantasia: v.nomeFantasia.trim() || null,
      inscricaoEstadual: v.inscricaoEstadual.trim() || null,
      categoria: v.categoria.trim() || null,
      condicaoPagamento: v.condicaoPagamento.trim() || null,
      prazoEntregaDias: prazo === null || Number.isNaN(prazo) ? null : prazo,
      contato: v.contato.trim() || null,
      email: v.email.trim() || null,
      telefone: digitos(v.telefone) || null,
      observacoes: v.observacoes.trim() || null,
      ...enderecoDoGrupo(this.endereco),
    };
  }
}
