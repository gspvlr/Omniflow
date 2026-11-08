import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Alcada, ApoioAlcadas } from '../../core/modelos';
import { Dialogo } from '../../shared/dialogo';
import { contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { iniciais } from '../../shared/formatos';
import { AlcadasService } from './alcadas.service';

@Component({
  selector: 'of-alcadas',
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes],
  templateUrl: './alcadas.html',
  styleUrl: './alcadas.css',
})
export class Alcadas implements OnInit {
  private readonly servico = inject(AlcadasService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly iniciais = iniciais;
  protected readonly resumo = resumoOpcoes;

  protected readonly lista = signal<Alcada[]>([]);
  protected readonly carregando = signal(true);
  protected readonly apoio = signal<ApoioAlcadas>({ usuarios: [], departamentos: [], filiais: [] });

  protected readonly busca = signal('');
  protected readonly situacoes = signal<string[]>(['ativo']);
  protected readonly filiais = signal<string[]>([]);
  protected readonly departamentos = signal<string[]>([]);

  protected readonly opcoesSituacao: OpcaoFiltro[] = [{ id: 'ativo', texto: 'Ativas' }, { id: 'inativo', texto: 'Inativas' }];
  protected readonly opcoesFilial = computed(() => this.apoio().filiais.map(f => ({ id: String(f.id), texto: f.nome })));
  protected readonly opcoesDepartamento = computed(() => this.apoio().departamentos.map(d => ({ id: String(d.id), texto: d.nome })));

  protected readonly temFiltro = computed(() =>
    !!this.busca() || this.situacoes().length !== 1 || this.situacoes()[0] !== 'ativo' ||
    this.filiais().length > 0 || this.departamentos().length > 0);

  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    return this.lista().filter(a =>
      (!busca || contem(a.usuario, busca) || contem(a.departamento, busca) || contem(a.filial, busca)) &&
      (this.situacoes().length === 0 || this.situacoes().includes(a.ativo ? 'ativo' : 'inativo')) &&
      (this.filiais().length === 0 || this.filiais().includes(String(a.idFilial))) &&
      (this.departamentos().length === 0 || this.departamentos().includes(String(a.idDepartamento))));
  });

  protected readonly dialogoAberto = signal(false);
  protected readonly editando = signal<Alcada | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});

  protected readonly form = this.fb.group({
    idUsuario: [0, Validators.min(1)],
    idDepartamento: [0, Validators.min(1)],
    idFilial: [0, Validators.min(1)],
    valor: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01), Validators.max(9999999999999.99)]),
  });

  async ngOnInit(): Promise<void> {
    try {
      await this.recarregar();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected limparFiltros(): void {
    this.busca.set('');
    this.situacoes.set(['ativo']);
    this.filiais.set([]);
    this.departamentos.set([]);
  }

  protected novo(): void {
    this.editando.set(null);
    this.erros.set({});
    this.form.reset({ idUsuario: 0, idDepartamento: 0, idFilial: this.apoio().filiais[0]?.id ?? 0, valor: null });
    this.liberarEscopo(true);
    this.dialogoAberto.set(true);
  }

  protected abrir(a: Alcada): void {
    this.editando.set(a);
    this.erros.set({});
    this.form.reset({ idUsuario: a.idUsuario, idDepartamento: a.idDepartamento, idFilial: a.idFilial, valor: a.valor });
    this.liberarEscopo(false);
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
      const v = this.form.getRawValue();
      const valor = v.valor ?? 0;
      const atual = this.editando();
      if (atual) {
        await this.servico.editarValor(atual.id, valor);
        this.avisos.sucesso('Alçada atualizada');
      } else {
        await this.servico.criar({ idUsuario: v.idUsuario, idDepartamento: v.idDepartamento, idFilial: v.idFilial, valor });
        this.avisos.sucesso('Alçada criada');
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

  protected async alterarSituacao(a: Alcada): Promise<void> {
    try {
      await this.servico.alterarSituacao(a.id, !a.ativo);
      this.avisos.sucesso(a.ativo ? 'Alçada inativada' : 'Alçada ativada');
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

  private liberarEscopo(liberar: boolean): void {
    for (const campo of ['idUsuario', 'idDepartamento', 'idFilial'] as const) {
      if (liberar) this.form.controls[campo].enable();
      else this.form.controls[campo].disable();
    }
  }

  private async recarregar(): Promise<void> {
    const [lista, apoio] = await Promise.all([this.servico.listar(), this.servico.apoio()]);
    this.lista.set(lista);
    this.apoio.set(apoio);
  }
}
