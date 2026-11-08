import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Fornecedor, FornecedorDados } from '../../core/modelos';
import { Dialogo } from '../../shared/dialogo';
import { contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { digitos, formatarDocumento, formatarTelefone } from '../../shared/formatos';
import { FornecedoresService } from './fornecedores.service';

@Component({
  selector: 'of-fornecedores',
  imports: [ReactiveFormsModule, DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes],
  templateUrl: './fornecedores.html',
  styleUrl: './fornecedores.css',
})
export class Fornecedores implements OnInit {
  private readonly servico = inject(FornecedoresService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly formatarDocumento = formatarDocumento;
  protected readonly formatarTelefone = formatarTelefone;
  protected readonly resumo = resumoOpcoes;

  protected readonly lista = signal<Fornecedor[]>([]);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly situacoes = signal<string[]>(['ativo']);
  protected readonly tipos = signal<string[]>([]);
  protected readonly opcoesSituacao: OpcaoFiltro[] = [{ id: 'ativo', texto: 'Ativos' }, { id: 'inativo', texto: 'Inativos' }];
  protected readonly opcoesTipo: OpcaoFiltro[] = [{ id: 'pj', texto: 'Empresa (CNPJ)' }, { id: 'pf', texto: 'Pessoa (CPF)' }];

  protected readonly temFiltro = computed(() =>
    !!this.busca() || this.situacoes().length !== 1 || this.situacoes()[0] !== 'ativo' || this.tipos().length > 0);

  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    const buscaDigitos = digitos(busca);
    return this.lista().filter(f =>
      (!busca || contem(f.razaoSocial, busca) || contem(f.nomeFantasia ?? '', busca) || contem(f.contato ?? '', busca) ||
        (buscaDigitos.length >= 3 && f.documento.includes(buscaDigitos))) &&
      (this.situacoes().length === 0 || this.situacoes().includes(f.ativo ? 'ativo' : 'inativo')) &&
      (this.tipos().length === 0 || this.tipos().includes(f.documento.length === 11 ? 'pf' : 'pj')));
  });

  protected readonly dialogoAberto = signal(false);
  protected readonly editando = signal<Fornecedor | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});

  protected readonly form = this.fb.group({
    razaoSocial: ['', [Validators.required, Validators.maxLength(150)]],
    nomeFantasia: ['', Validators.maxLength(150)],
    documento: ['', Validators.required],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    telefone: [''],
    contato: ['', Validators.maxLength(100)],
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

  protected limparFiltros(): void {
    this.busca.set('');
    this.situacoes.set(['ativo']);
    this.tipos.set([]);
  }

  protected novo(): void {
    this.editando.set(null);
    this.erros.set({});
    this.form.reset();
    this.dialogoAberto.set(true);
  }

  protected abrir(f: Fornecedor): void {
    this.editando.set(f);
    this.erros.set({});
    this.form.reset({
      razaoSocial: f.razaoSocial,
      nomeFantasia: f.nomeFantasia ?? '',
      documento: formatarDocumento(f.documento),
      email: f.email ?? '',
      telefone: formatarTelefone(f.telefone),
      contato: f.contato ?? '',
    });
    this.dialogoAberto.set(true);
  }

  protected mascarar(campo: 'documento' | 'telefone', evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.form.controls[campo].setValue(campo === 'documento' ? formatarDocumento(valor) : formatarTelefone(valor));
  }

  protected async salvar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.avisos.info('Confira os campos obrigatórios.');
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

  private async recarregar(): Promise<void> {
    this.lista.set(await this.servico.listar());
  }

  private dadosDoForm(): FornecedorDados {
    const v = this.form.getRawValue();
    return {
      razaoSocial: v.razaoSocial.trim(),
      nomeFantasia: v.nomeFantasia.trim() || null,
      documento: digitos(v.documento),
      email: v.email.trim() || null,
      telefone: digitos(v.telefone) || null,
      contato: v.contato.trim() || null,
    };
  }
}
