import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Filial, FilialDados } from '../../core/modelos';
import { Dialogo } from '../../shared/dialogo';
import { contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { digitos, formatarCnpj } from '../../shared/formatos';
import { FiliaisService } from './filiais.service';

@Component({
  selector: 'of-filiais',
  imports: [ReactiveFormsModule, DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes],
  templateUrl: './filiais.html',
  styleUrl: './filiais.css',
})
export class Filiais implements OnInit {
  private readonly servico = inject(FiliaisService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly formatarCnpj = formatarCnpj;
  protected readonly resumo = resumoOpcoes;

  protected readonly lista = signal<Filial[]>([]);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly situacoes = signal<string[]>(['ativo']);
  protected readonly opcoesSituacao: OpcaoFiltro[] = [{ id: 'ativo', texto: 'Ativas' }, { id: 'inativo', texto: 'Inativas' }];

  protected readonly temFiltro = computed(() =>
    !!this.busca() || this.situacoes().length !== 1 || this.situacoes()[0] !== 'ativo');

  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    const buscaDigitos = digitos(busca);
    return this.lista().filter(f =>
      (!busca || contem(f.nome, busca) || contem(f.razaoSocial, busca) || (buscaDigitos.length >= 3 && f.cnpj.includes(buscaDigitos))) &&
      (this.situacoes().length === 0 || this.situacoes().includes(f.ativo ? 'ativo' : 'inativo')));
  });

  protected readonly dialogoAberto = signal(false);
  protected readonly editando = signal<Filial | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(100)]],
    razaoSocial: ['', [Validators.required, Validators.maxLength(150)]],
    cnpj: ['', Validators.required],
    emailNf: ['', [Validators.email, Validators.maxLength(150)]],
    endereco: ['', Validators.maxLength(250)],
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
    this.form.reset();
    this.dialogoAberto.set(true);
  }

  protected abrir(f: Filial): void {
    this.editando.set(f);
    this.erros.set({});
    this.form.reset({
      nome: f.nome,
      razaoSocial: f.razaoSocial,
      cnpj: formatarCnpj(f.cnpj),
      emailNf: f.emailNf ?? '',
      endereco: f.endereco ?? '',
    });
    this.dialogoAberto.set(true);
  }

  protected mascararCnpj(evento: Event): void {
    this.form.controls.cnpj.setValue(formatarCnpj((evento.target as HTMLInputElement).value));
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
        this.avisos.sucesso('Filial atualizada');
      } else {
        await this.servico.criar(dados);
        this.avisos.sucesso('Filial criada');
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

  protected async alterarSituacao(f: Filial): Promise<void> {
    try {
      await this.servico.alterarSituacao(f.id, !f.ativo);
      this.avisos.sucesso(f.ativo ? 'Filial inativada' : 'Filial ativada');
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

  private dadosDoForm(): FilialDados {
    const v = this.form.getRawValue();
    return {
      nome: v.nome.trim(),
      razaoSocial: v.razaoSocial.trim(),
      cnpj: digitos(v.cnpj),
      emailNf: v.emailNf.trim() || null,
      endereco: v.endereco.trim() || null,
    };
  }
}
