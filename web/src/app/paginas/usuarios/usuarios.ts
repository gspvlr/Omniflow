import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth';
import { AvisosService, errosPorCampo } from '../../core/avisos';
import { ApoioUsuarios, Usuario, UsuarioDados, UsuarioResumo } from '../../core/modelos';
import { Cabecalho } from '../../shared/cabecalho';
import { CampoData } from '../../shared/campo-data';
import { Dialogo } from '../../shared/dialogo';
import { Icone } from '../../shared/icone';
import { Exportacao, Exportar } from '../../shared/exportar';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, resumoOpcoes } from '../../shared/filtros/filtros';
import { BuscaPessoa, Pessoa } from '../../shared/busca-pessoa';
import { digitos, formatarCpf, formatarTelefone, iniciais } from '../../shared/formatos';
import { UsuariosService } from './usuarios.service';

const visoesUsuario: { id: string; rotulo: string; destaque?: boolean; filtro: (u: UsuarioResumo) => boolean }[] = [
  { id: 'ativos', rotulo: 'Ativos', filtro: u => u.ativo },
  { id: 'nunca', rotulo: 'Nunca acessaram', destaque: true, filtro: u => u.ativo && !u.ultimoAcesso },
  { id: 'inativos', rotulo: 'Inativos', filtro: u => !u.ativo },
  { id: 'todos', rotulo: 'Todos', filtro: () => true },
];

@Component({
  selector: 'of-usuarios',
  imports: [ReactiveFormsModule, DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes, BarraFiltros, Cabecalho, Icone, Abas, Paginacao, Exportar, CampoData, LinhasQueCabem, BuscaPessoa],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class Usuarios implements OnInit {
  private readonly servico = inject(UsuariosService);
  private readonly avisos = inject(AvisosService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly formatarCpf = formatarCpf;
  protected readonly iniciais = iniciais;
  protected readonly resumo = resumoOpcoes;

  protected readonly lista = signal<UsuarioResumo[]>([]);
  protected readonly carregando = signal(true);
  protected readonly apoio = signal<ApoioUsuarios>({ filiais: [], departamentos: [], modulos: [], gestores: [], cargos: [] });

  protected readonly busca = signal('');
  protected readonly aba = signal('ativos');
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly filiais = signal<string[]>([]);
  protected readonly departamentos = signal<string[]>([]);
  protected readonly cargos = signal<string[]>([]);

  protected readonly opcoesFilial = computed(() => this.apoio().filiais.map(f => ({ id: String(f.id), texto: f.nome })));
  protected readonly opcoesDepartamento = computed(() => this.apoio().departamentos.map(d => ({ id: String(d.id), texto: d.nome })));
  protected readonly opcoesCargo = computed(() => this.apoio().cargos.map(c => ({ id: c, texto: c })));
  protected readonly gruposModulos = computed(() => {
    const grupos = new Map<string, { id: number; descricao: string }[]>();
    for (const m of this.apoio().modulos) grupos.set(m.grupo, [...(grupos.get(m.grupo) ?? []), m]);
    return [...grupos.entries()].map(([grupo, modulos]) => ({ grupo, modulos }));
  });

  protected readonly temFiltro = computed(() =>
    !!this.busca() ||
    this.filiais().length > 0 || this.departamentos().length > 0 || this.cargos().length > 0);

  private readonly base = computed(() => {
    const busca = this.busca().trim();
    const buscaDigitos = digitos(busca);
    return this.lista().filter(u =>
      (!busca || contem(u.nome, busca) || contem(u.login, busca) || contem(u.email, busca) || (buscaDigitos.length >= 3 && (u.cpf ?? '').includes(buscaDigitos))) &&
      (this.filiais().length === 0 || this.filiais().includes(String(u.idFilial))) &&
      (this.departamentos().length === 0 || this.departamentos().includes(String(u.idDepartamento))) &&
      (this.cargos().length === 0 || this.cargos().includes(u.cargo ?? '')));
  });
  protected readonly abas = computed<Aba[]>(() => visoesUsuario.map(v => ({ id: v.id, rotulo: v.rotulo, destaque: v.destaque, quantidade: this.base().filter(v.filtro).length })));
  protected readonly filtrada = computed(() => this.base().filter(visoesUsuario.find(v => v.id === this.aba())?.filtro ?? (() => true)));
  protected readonly paginaAtual = computed(() => pagina(this.filtrada(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));

  protected readonly dialogoAberto = signal(false);
  protected readonly editando = signal<Usuario | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erros = signal<Record<string, string>>({});
  protected readonly permissoes = signal<Set<string>>(new Set());
  protected readonly gestoresDisponiveis = computed(() => this.apoio().gestores.filter(g => g.id !== this.editando()?.id));
  protected readonly pessoasGestoras = computed<Pessoa[]>(() => {
    const cargos = new Map(this.lista().map(u => [u.id, u.cargo]));
    return this.gestoresDisponiveis().map(g => ({ id: g.id, nome: g.nome, detalhe: cargos.get(g.id) ?? null }));
  });

  protected readonly etapas = [
    { n: 1, titulo: 'Dados pessoais', dica: 'Nome, CPF e admissão' },
    { n: 2, titulo: 'Contato e acesso', dica: 'E-mail, login e telefones' },
    { n: 3, titulo: 'Organização', dica: 'Filial, departamento e gestor' },
    { n: 4, titulo: 'Permissões', dica: 'Módulos por filial' },
    { n: 5, titulo: 'Revisão', dica: 'Conferir e salvar' },
  ];
  protected readonly etapa = signal(1);
  protected readonly etapaMaxima = signal(1);
  protected readonly tentouEtapa = signal(false);
  private readonly camposDaEtapa: Record<number, { campo: 'nome' | 'cpf' | 'email' | 'login' | 'idFilial' | 'idDepartamento'; rotulo: string }[]> = {
    1: [{ campo: 'nome', rotulo: 'o nome' }, { campo: 'cpf', rotulo: 'o CPF' }],
    2: [{ campo: 'email', rotulo: 'o e-mail' }, { campo: 'login', rotulo: 'o login' }],
    3: [{ campo: 'idFilial', rotulo: 'a filial' }, { campo: 'idDepartamento', rotulo: 'o departamento' }],
  };

  protected readonly form = this.fb.group({
    nome: ['', [Validators.required, Validators.maxLength(150)]],
    cpf: ['', Validators.required],
    matricula: [''],
    dataAdmissao: [''],
    email: ['', [Validators.required, Validators.email]],
    telefone: [''],
    celular: [''],
    login: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9._-]{3,60}$/)]],
    idFilial: [0, Validators.min(1)],
    idDepartamento: [0, Validators.min(1)],
    cargo: [''],
    idGestor: [0],
    idSupervisor: [0],
    eGestor: [false],
  });

  async ngOnInit(): Promise<void> {
    try {
      const [lista, apoio] = await Promise.all([this.servico.listar(), this.servico.apoio()]);
      this.lista.set(lista);
      this.apoio.set(apoio);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected limparFiltros(): void {
    this.busca.set('');
    this.filiais.set([]);
    this.departamentos.set([]);
    this.cargos.set([]);
  }

  protected trocarAba(id: string): void {
    this.aba.set(id);
    this.pagina.set(1);
  }

  protected readonly dadosExportacao = (): Exportacao => ({
    nome: `usuarios-${this.aba()}`,
    titulo: `Usuários · ${this.abas().find(a => a.id === this.aba())?.rotulo ?? ''}`,
    cabecalhos: ['Nome', 'Login', 'E-mail', 'CPF', 'Cargo', 'Departamento', 'Filial', 'Gestor', 'Situação'],
    linhas: this.filtrada().map(u => [u.nome, u.login, u.email, formatarCpf(u.cpf), u.cargo, u.departamento, u.filial, u.gestor, u.ativo ? 'Ativo' : 'Inativo']),
  });

  protected pendentes(n: number): string[] {
    const faltas = (this.camposDaEtapa[n] ?? []).filter(c => this.form.controls[c.campo].invalid).map(c => c.rotulo);
    if (n === 4 && this.permissoes().size === 0) faltas.push('ao menos um módulo');
    return faltas;
  }

  protected juntar(itens: string[]): string {
    return new Intl.ListFormat('pt-BR').format(itens);
  }

  protected avancar(): void {
    const atual = this.etapa();
    (this.camposDaEtapa[atual] ?? []).forEach(c => this.form.controls[c.campo].markAsTouched());
    if (this.pendentes(atual).length) {
      this.tentouEtapa.set(true);
      return;
    }
    this.tentouEtapa.set(false);
    this.etapa.set(atual + 1);
    this.etapaMaxima.update(m => Math.max(m, atual + 1));
  }

  protected irPara(n: number): void {
    if (n > this.etapaMaxima()) return;
    this.tentouEtapa.set(false);
    this.etapa.set(n);
  }

  protected nomeFilial(): string {
    return this.apoio().filiais.find(f => f.id === this.form.value.idFilial)?.nome ?? '—';
  }

  protected nomeDepartamento(): string {
    return this.apoio().departamentos.find(d => d.id === this.form.value.idDepartamento)?.nome ?? '—';
  }

  protected novo(): void {
    this.etapa.set(1);
    this.etapaMaxima.set(1);
    this.tentouEtapa.set(false);
    this.editando.set(null);
    this.erros.set({});
    this.form.reset({ idFilial: this.apoio().filiais[0]?.id ?? 0, idDepartamento: 0, idGestor: 0, idSupervisor: 0, eGestor: false });
    this.permissoes.set(new Set(this.apoio().filiais.slice(0, 1).map(f => `${f.id}:1`)));
    this.dialogoAberto.set(true);
  }

  protected async abrir(id: number): Promise<void> {
    try {
      const u = await this.servico.obter(id);
      this.etapa.set(1);
      this.etapaMaxima.set(this.etapas.length);
      this.tentouEtapa.set(false);
      this.editando.set(u);
      this.erros.set({});
      this.form.reset({
        nome: u.nome,
        cpf: formatarCpf(u.cpf),
        matricula: u.matricula ?? '',
        dataAdmissao: u.dataAdmissao?.slice(0, 10) ?? '',
        email: u.email,
        telefone: formatarTelefone(u.telefone),
        celular: formatarTelefone(u.celular),
        login: u.login,
        idFilial: u.idFilial ?? 0,
        idDepartamento: u.idDepartamento ?? 0,
        cargo: u.cargo ?? '',
        idGestor: u.idGestor ?? 0,
        idSupervisor: u.idSupervisor ?? 0,
        eGestor: u.eGestor,
      });
      this.permissoes.set(new Set(u.permissoes.map(p => `${p.idFilial}:${p.idModulo}`)));
      this.dialogoAberto.set(true);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected mascarar(campo: 'cpf' | 'telefone' | 'celular', evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.form.controls[campo].setValue(campo === 'cpf' ? formatarCpf(valor) : formatarTelefone(valor));
  }

  protected temPermissao(idFilial: number, idModulo: number): boolean {
    return this.permissoes().has(`${idFilial}:${idModulo}`);
  }

  protected alternarPermissao(idFilial: number, idModulo: number): void {
    const chave = `${idFilial}:${idModulo}`;
    this.permissoes.update(atual => {
      const novo = new Set(atual);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });
  }

  protected filialCompleta(idFilial: number): boolean {
    return this.apoio().modulos.every(m => this.temPermissao(idFilial, m.id));
  }

  protected alternarFilial(idFilial: number): void {
    const marcar = !this.filialCompleta(idFilial);
    this.permissoes.update(atual => {
      const novo = new Set(atual);
      for (const m of this.apoio().modulos) {
        if (marcar) novo.add(`${idFilial}:${m.id}`);
        else novo.delete(`${idFilial}:${m.id}`);
      }
      return novo;
    });
  }

  protected async salvar(): Promise<void> {
    if (this.form.invalid || this.permissoes().size === 0) {
      this.form.markAllAsTouched();
      const comFalta = this.etapas.find(e => this.pendentes(e.n).length);
      if (comFalta) {
        this.etapa.set(comFalta.n);
        this.tentouEtapa.set(true);
      }
      return;
    }
    this.salvando.set(true);
    this.erros.set({});
    try {
      const dados = this.dadosDoForm();
      const atual = this.editando();
      if (atual) {
        await this.servico.editar(atual.id, dados);
        this.avisos.sucesso('Usuário atualizado');
      } else {
        const criado = await this.servico.criar(dados);
        if (criado.emailEnviado) this.avisos.sucesso(`Usuário criado. Link de acesso enviado para ${dados.email}`);
        else this.avisos.info('Usuário criado, mas o e-mail não saiu. Use "Reenviar acesso".');
      }
      this.dialogoAberto.set(false);
      await this.recarregar();
    } catch (erro) {
      this.erros.set(errosPorCampo(erro));
      const chaves = Object.keys(this.erros());
      const etapaErro = [1, 2, 3].find(n => (this.camposDaEtapa[n] ?? []).some(c => chaves.includes(c.campo)));
      if (etapaErro) this.etapa.set(etapaErro);
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }

  protected async alterarSituacao(u: Usuario): Promise<void> {
    try {
      await this.servico.alterarSituacao(u.id, !u.ativo);
      this.avisos.sucesso(u.ativo ? 'Usuário inativado' : 'Usuário ativado');
      this.dialogoAberto.set(false);
      await this.recarregar();
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected async reenviarAcesso(u: Usuario): Promise<void> {
    try {
      const resposta = await this.servico.reenviarAcesso(u.id);
      if (resposta.emailEnviado) this.avisos.sucesso(`Link de acesso enviado para ${u.email}`);
      else this.avisos.info('O e-mail não saiu. Confira a configuração de e-mail.');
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

  protected ehVoceMesmo(u: Usuario | null): boolean {
    return !!u && u.id === this.auth.usuario()?.id;
  }

  private async recarregar(): Promise<void> {
    const [lista, apoio] = await Promise.all([this.servico.listar(), this.servico.apoio()]);
    this.lista.set(lista);
    this.apoio.set(apoio);
  }

  private dadosDoForm(): UsuarioDados {
    const v = this.form.getRawValue();
    return {
      nome: v.nome.trim(),
      cpf: digitos(v.cpf),
      email: v.email.trim(),
      login: v.login.trim(),
      matricula: v.matricula.trim() || null,
      telefone: digitos(v.telefone) || null,
      celular: digitos(v.celular) || null,
      cargo: v.cargo.trim() || null,
      dataAdmissao: v.dataAdmissao || null,
      idDepartamento: v.idDepartamento,
      idFilial: v.idFilial,
      idGestor: v.idGestor || null,
      idSupervisor: v.idSupervisor || null,
      eGestor: v.eGestor,
      permissoes: [...this.permissoes()].map(chave => {
        const [idFilial, idModulo] = chave.split(':').map(Number);
        return { idFilial, idModulo };
      }),
    };
  }
}
