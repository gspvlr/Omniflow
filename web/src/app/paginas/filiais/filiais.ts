import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { Filial, FilialDados } from '../../core/modelos';
import { Cabecalho } from '../../shared/cabecalho';
import { CamposEndereco, enderecoDoGrupo, grupoEndereco, linhaEndereco, preencherGrupo } from '../../shared/campos-endereco';
import { Dialogo } from '../../shared/dialogo';
import { Exportacao, Exportar } from '../../shared/exportar';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { CampoMoeda } from '../../shared/campo-moeda';
import { digitos, formatarCnpj, formatarDecimal, formatarTelefone, lerDecimal } from '../../shared/formatos';
import { FiliaisService } from './filiais.service';
import { Carregando } from '../../shared/carregando';

@Component({
  selector: 'of-filiais',
  imports: [Carregando, ReactiveFormsModule, DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes, BarraFiltros, Cabecalho, Exportar, Icone, LinhasQueCabem, Paginacao, Abas, CamposEndereco, CampoMoeda],
  templateUrl: './filiais.html',
  styleUrl: './filiais.css',
})
export class Filiais implements OnInit {
  private readonly servico = inject(FiliaisService);
  private readonly avisos = inject(AvisosService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly formatarCnpj = formatarCnpj;
  protected readonly formatarTelefone = formatarTelefone;
  protected readonly linhaEndereco = linhaEndereco;
  protected readonly resumo = resumoOpcoes;

  protected readonly lista = signal<Filial[]>([]);
  protected readonly carregando = signal(true);
  protected readonly busca = signal('');
  protected readonly aba = signal('ativas');
  protected readonly ufs = signal<string[]>([]);
  protected readonly cidades = signal<string[]>([]);

  protected readonly abas = computed<Aba[]>(() => {
    const lista = this.lista();
    const ativas = lista.filter(f => f.ativo).length;
    return [
      { id: 'ativas', rotulo: 'Ativas', quantidade: ativas },
      { id: 'inativas', rotulo: 'Inativas', quantidade: lista.length - ativas },
      { id: 'todas', rotulo: 'Todas', quantidade: lista.length },
    ];
  });
  protected readonly opcoesUf = computed<OpcaoFiltro[]>(() => [...new Set(this.lista().map(f => f.uf).filter((u): u is string => !!u))].sort().map(u => ({ id: u, texto: u })));
  protected readonly opcoesCidade = computed<OpcaoFiltro[]>(() =>
    [...new Set(this.lista().map(f => f.cidade).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(c => ({ id: c, texto: c })));

  protected readonly temFiltro = computed(() => !!this.busca().trim() || this.ufs().length > 0 || this.cidades().length > 0);

  protected readonly filtrada = computed(() => {
    const busca = this.busca().trim();
    const buscaDigitos = digitos(busca);
    const aba = this.aba();
    return this.lista().filter(f =>
      (aba === 'todas' || f.ativo === (aba === 'ativas')) &&
      (!busca || [f.nome, f.razaoSocial, f.cidade, f.bairro].some(t => contem(t, busca)) || (buscaDigitos.length >= 3 && f.cnpj.includes(buscaDigitos))) &&
      (this.ufs().length === 0 || this.ufs().includes(f.uf ?? '')) &&
      (this.cidades().length === 0 || this.cidades().includes(f.cidade ?? '')));
  });
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly paginaAtual = computed(() => pagina(this.filtrada(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));
  protected readonly dadosExportacao = (): Exportacao => ({
    nome: 'filiais',
    titulo: 'Filiais',
    cabecalhos: ['Nome', 'Razão social', 'CNPJ', 'Inscrição estadual', 'Telefone', 'E-mail para NF', 'Endereço', 'Cidade', 'UF', 'Situação'],
    linhas: this.filtrada().map(f => [f.nome, f.razaoSocial, formatarCnpj(f.cnpj), f.inscricaoEstadual, formatarTelefone(f.telefone), f.emailNf, linhaEndereco(f) || f.endereco, f.cidade, f.uf, f.ativo ? 'Ativa' : 'Inativa']),
  });

  protected readonly dialogoAberto = signal(false);
  protected readonly editando = signal<Filial | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});

  protected readonly endereco = grupoEndereco();
  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(100)]],
    razaoSocial: ['', [Validators.required, Validators.maxLength(150)]],
    cnpj: ['', Validators.required],
    inscricaoEstadual: ['', Validators.maxLength(20)],
    telefone: [''],
    emailNf: ['', [Validators.email, Validators.maxLength(150)]],
    instrucoesEntrega: ['', Validators.maxLength(250)],
    orcamento: [''],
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
    this.ufs.set([]);
    this.cidades.set([]);
  }

  protected novo(): void {
    this.editando.set(null);
    this.erros.set({});
    this.form.reset();
    preencherGrupo(this.endereco, null);
    this.dialogoAberto.set(true);
  }

  protected abrir(f: Filial): void {
    this.editando.set(f);
    this.erros.set({});
    this.form.reset({
      nome: f.nome,
      razaoSocial: f.razaoSocial,
      cnpj: formatarCnpj(f.cnpj),
      inscricaoEstadual: f.inscricaoEstadual ?? '',
      telefone: formatarTelefone(f.telefone),
      emailNf: f.emailNf ?? '',
      instrucoesEntrega: f.instrucoesEntrega ?? '',
      orcamento: formatarDecimal(f.orcamentoMensal ?? null),
    });
    preencherGrupo(this.endereco, f);
    this.dialogoAberto.set(true);
  }

  protected mascararCnpj(evento: Event): void {
    this.form.controls.cnpj.setValue(formatarCnpj((evento.target as HTMLInputElement).value));
  }

  protected mascararTelefone(evento: Event): void {
    this.form.controls.telefone.setValue(formatarTelefone((evento.target as HTMLInputElement).value));
  }

  protected previa(): FilialDados {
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
    const endereco = enderecoDoGrupo(this.endereco);
    return {
      nome: v.nome.trim(),
      razaoSocial: v.razaoSocial.trim(),
      cnpj: digitos(v.cnpj),
      inscricaoEstadual: v.inscricaoEstadual.trim() || null,
      telefone: digitos(v.telefone) || null,
      emailNf: v.emailNf.trim() || null,
      endereco: endereco.logradouro ? null : this.editando()?.endereco ?? null,
      instrucoesEntrega: v.instrucoesEntrega.trim() || null,
      orcamentoMensal: lerDecimal(v.orcamento),
      ...endereco,
    };
  }
}
