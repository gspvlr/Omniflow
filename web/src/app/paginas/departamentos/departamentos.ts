import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Departamento } from '../../core/modelos';
import { Dialogo } from '../../shared/dialogo';
import { contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { DepartamentosService } from './departamentos.service';

@Component({
  selector: 'of-departamentos',
  imports: [ReactiveFormsModule, DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes],
  templateUrl: './departamentos.html',
  styleUrl: './departamentos.css',
})
export class Departamentos implements OnInit {
  private readonly servico = inject(DepartamentosService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly resumo = resumoOpcoes;

  protected readonly lista = signal<Departamento[]>([]);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly situacoes = signal<string[]>(['ativo']);
  protected readonly opcoesSituacao: OpcaoFiltro[] = [{ id: 'ativo', texto: 'Ativos' }, { id: 'inativo', texto: 'Inativos' }];

  protected readonly temFiltro = computed(() =>
    !!this.busca() || this.situacoes().length !== 1 || this.situacoes()[0] !== 'ativo');

  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    return this.lista().filter(d =>
      (!busca || contem(d.nome, busca)) &&
      (this.situacoes().length === 0 || this.situacoes().includes(d.ativo ? 'ativo' : 'inativo')));
  });

  protected readonly dialogoAberto = signal(false);
  protected readonly editando = signal<Departamento | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(100)]],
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
  }

  protected novo(): void {
    this.editando.set(null);
    this.erros.set({});
    this.form.reset({ nome: '' });
    this.dialogoAberto.set(true);
  }

  protected abrir(d: Departamento): void {
    this.editando.set(d);
    this.erros.set({});
    this.form.reset({ nome: d.nome });
    this.dialogoAberto.set(true);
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
      const dados = { nome: this.form.getRawValue().nome.trim() };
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
