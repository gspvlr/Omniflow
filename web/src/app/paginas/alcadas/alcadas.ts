import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { AvisosService } from '../../core/avisos';
import { Alcada, ApoioAlcadas, PessoaOpcao } from '../../core/modelos';
import { PessoasService } from '../../core/pessoas';
import { BuscaPessoa, Pessoa } from '../../shared/busca-pessoa';
import { DatePipe } from '@angular/common';
import { CampoSelecao } from '../../shared/campo-selecao';
import { Cabecalho } from '../../shared/cabecalho';
import { Dialogo } from '../../shared/dialogo';
import { Exportacao, Exportar } from '../../shared/exportar';
import { formatarDecimal, formatarMoeda, iniciais, lerDecimal } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, resumoOpcoes } from '../../shared/filtros/filtros';
import { AlcadasService } from './alcadas.service';

interface Aprovador {
  idUsuario: number;
  nome: string;
  login: string | null;
  cargo: string | null;
  regras: Alcada[];
  ativas: number;
  teto: number;
  piso: number;
  departamentos: number;
  filiais: number;
}

interface Combinacao {
  idDepartamento: number;
  departamento: string;
  idFilial: number;
  filial: string;
  atual: Alcada | null;
}

const RAPIDOS = [5000, 15000, 50000, 100000];
const REVISAR_A_PARTIR = 50;

function agrupar(regras: Alcada[], extras: Map<number, PessoaOpcao>): Aprovador[] {
  const grupos = new Map<number, Alcada[]>();
  for (const r of regras) grupos.set(r.idUsuario, [...(grupos.get(r.idUsuario) ?? []), r]);
  return [...grupos.entries()]
    .map(([idUsuario, lista]) => {
      const valores = lista.map(r => r.valor);
      const extra = extras.get(idUsuario);
      return {
        idUsuario,
        nome: lista[0].usuario,
        login: lista[0].login ?? extra?.login ?? null,
        cargo: lista[0].cargo ?? extra?.cargo ?? null,
        regras: [...lista].sort((a, b) => a.departamento.localeCompare(b.departamento, 'pt-BR') || a.filial.localeCompare(b.filial, 'pt-BR')),
        ativas: lista.filter(r => r.ativo).length,
        teto: Math.max(...valores),
        piso: Math.min(...valores),
        departamentos: new Set(lista.map(r => r.idDepartamento)).size,
        filiais: new Set(lista.map(r => r.idFilial)).size,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

@Component({
  selector: 'of-alcadas',
  imports: [DatePipe, Dialogo, FiltroBusca, FiltroChip, FiltroOpcoes, BarraFiltros, Cabecalho, Exportar, Icone, LinhasQueCabem, Paginacao, Abas, BuscaPessoa, CampoSelecao],
  templateUrl: './alcadas.html',
  styleUrl: './alcadas.css',
})
export class Alcadas implements OnInit {
  private readonly servico = inject(AlcadasService);
  private readonly pessoasServico = inject(PessoasService);
  private readonly avisos = inject(AvisosService);

  protected readonly iniciais = iniciais;
  protected readonly resumo = resumoOpcoes;
  protected readonly moeda = formatarMoeda;
  protected readonly rapidos = RAPIDOS;

  protected readonly lista = signal<Alcada[]>([]);
  protected readonly carregando = signal(true);
  protected readonly apoio = signal<ApoioAlcadas>({ usuarios: [], departamentos: [], filiais: [] });
  private readonly extras = signal(new Map<number, PessoaOpcao>());

  protected readonly busca = signal('');
  protected readonly aba = signal('ativas');
  protected readonly filiais = signal<string[]>([]);
  protected readonly departamentos = signal<string[]>([]);
  protected readonly opcoesFilial = computed(() => this.apoio().filiais.map(f => ({ id: String(f.id), texto: f.nome })));
  protected readonly opcoesDepartamento = computed(() => this.apoio().departamentos.map(d => ({ id: String(d.id), texto: d.nome })));
  protected readonly temFiltro = computed(() => !!this.busca().trim() || this.filiais().length > 0 || this.departamentos().length > 0);

  private readonly regrasDaBusca = computed(() => {
    const busca = this.busca().trim();
    const extras = this.extras();
    return this.lista().filter(r =>
      (!busca || [r.usuario, r.login ?? extras.get(r.idUsuario)?.login, r.departamento, r.filial].some(t => contem(t, busca))) &&
      (this.filiais().length === 0 || this.filiais().includes(String(r.idFilial))) &&
      (this.departamentos().length === 0 || this.departamentos().includes(String(r.idDepartamento))));
  });
  protected readonly abas = computed<Aba[]>(() => {
    const regras = this.regrasDaBusca();
    const pessoas = (lista: Alcada[]) => new Set(lista.map(r => r.idUsuario)).size;
    return [
      { id: 'ativas', rotulo: 'Com alçada ativa', quantidade: pessoas(regras.filter(r => r.ativo)) },
      { id: 'inativas', rotulo: 'Com alçada inativa', quantidade: pessoas(regras.filter(r => !r.ativo)) },
      { id: 'todas', rotulo: 'Todos os aprovadores', quantidade: pessoas(regras) },
    ];
  });
  protected readonly aprovadores = computed(() => {
    const aba = this.aba();
    const regras = this.regrasDaBusca().filter(r => aba === 'todas' || r.ativo === (aba === 'ativas'));
    const ids = new Set(regras.map(r => r.idUsuario));
    return agrupar(this.lista().filter(r => ids.has(r.idUsuario)), this.extras());
  });
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly paginaAtual = computed(() => pagina(this.aprovadores(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));
  protected readonly dadosExportacao = (): Exportacao => ({
    nome: 'alcadas',
    titulo: 'Alçadas de aprovação',
    cabecalhos: ['Aprovador', 'Login', 'Departamento', 'Filial', 'Aprova até (R$)', 'Situação'],
    linhas: this.aprovadores().flatMap(a => a.regras.map(r => [a.nome, a.login, r.departamento, r.filial, r.valor, r.ativo ? 'Ativa' : 'Inativa'])),
  });

  protected readonly idAberto = signal<number | null>(null);
  protected readonly aberto = computed(() => {
    const id = this.idAberto();
    return id === null ? null : agrupar(this.lista().filter(r => r.idUsuario === id), this.extras())[0] ?? null;
  });
  protected readonly editando = signal<Alcada | null>(null);
  protected readonly regraAberta = signal<number | null>(null);
  protected readonly excluindo = signal<Alcada | null>(null);
  protected readonly excluindoAgora = signal(false);
  protected readonly molde = signal<Alcada | null>(null);
  protected readonly valorEdicao = signal('');
  protected readonly ativaEdicao = signal(true);
  protected readonly salvandoEdicao = signal(false);
  protected readonly formatar = formatarDecimal;
  protected readonly valorEditado = computed(() => lerDecimal(this.valorEdicao()));
  protected readonly mudancas = computed(() => {
    const r = this.editando();
    if (!r) return [];
    const lista: { rotulo: string; antes: string; depois: string }[] = [];
    const valor = this.valorEditado();
    if (valor !== null && !Number.isNaN(valor) && valor > 0 && valor !== r.valor) lista.push({ rotulo: 'Limite', antes: formatarMoeda(r.valor), depois: formatarMoeda(valor) });
    if (this.ativaEdicao() !== r.ativo) lista.push({ rotulo: 'Situação', antes: r.ativo ? 'Ativa' : 'Inativa', depois: this.ativaEdicao() ? 'Ativa' : 'Inativa' });
    return lista;
  });

  protected readonly criando = signal(false);
  protected readonly novoAprovador = signal<number | null>(null);
  protected readonly novosDepartamentos = signal<string[]>([]);
  protected readonly novasFiliais = signal<string[]>([]);
  protected readonly novoValor = signal('');
  protected readonly novaAtiva = signal(true);
  protected readonly substituir = signal(true);
  protected readonly revisado = signal(false);
  protected readonly enviando = signal(false);
  protected readonly tentou = signal(false);

  protected readonly pessoas = computed<Pessoa[]>(() => {
    const extras = this.extras();
    return this.apoio().usuarios.map(u => {
      const regras = this.lista().filter(r => r.idUsuario === u.id && r.ativo);
      const extra = extras.get(u.id);
      const alcadas = regras.length ? `${regras.length} ${regras.length === 1 ? 'alçada' : 'alçadas'} · teto ${formatarMoeda(Math.max(...regras.map(r => r.valor)))}` : 'Sem alçadas';
      return { id: u.id, nome: u.nome, detalhe: [extra?.login, extra?.cargo, alcadas].filter(Boolean).join(' · ') };
    });
  });
  protected readonly valorNovo = computed(() => lerDecimal(this.novoValor()));
  protected readonly combinacoes = computed<Combinacao[]>(() => {
    const id = this.novoAprovador();
    const deps = this.apoio().departamentos.filter(d => this.novosDepartamentos().includes(String(d.id)));
    const fils = this.apoio().filiais.filter(f => this.novasFiliais().includes(String(f.id)));
    return deps.flatMap(d => fils.map(f => ({
      idDepartamento: d.id, departamento: d.nome, idFilial: f.id, filial: f.nome,
      atual: this.lista().find(r => r.idUsuario === id && r.idDepartamento === d.id && r.idFilial === f.id) ?? null,
    })));
  });
  protected readonly conflitos = computed(() => this.combinacoes().filter(c => c.atual).length);
  protected readonly precisaRevisar = computed(() => this.combinacoes().length >= REVISAR_A_PARTIR);
  protected readonly faltando = computed(() => {
    const faltas: string[] = [];
    if (!this.novoAprovador()) faltas.push('o aprovador');
    if (!this.novosDepartamentos().length) faltas.push('ao menos um departamento');
    if (!this.novasFiliais().length) faltas.push('ao menos uma filial');
    const valor = this.valorNovo();
    if (valor === null || Number.isNaN(valor) || valor <= 0) faltas.push('o valor máximo');
    if (this.precisaRevisar() && !this.revisado()) faltas.push('a confirmação do escopo');
    return faltas;
  });
  protected readonly acaoCriar = computed(() => {
    const novas = this.combinacoes().length - this.conflitos();
    const atualiza = this.substituir() ? this.conflitos() : 0;
    if (!novas && atualiza) return `Atualizar ${atualiza} ${atualiza === 1 ? 'alçada' : 'alçadas'}`;
    return `Criar ${novas} ${novas === 1 ? 'alçada' : 'alçadas'}${atualiza ? ` e atualizar ${atualiza}` : ''}`;
  });

  async ngOnInit(): Promise<void> {
    this.pessoasServico.listar().then(lista => this.extras.set(new Map(lista.map(p => [p.id, p])))).catch(() => {});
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

  protected trocarAba(aba: string): void {
    this.aba.set(aba);
    this.pagina.set(1);
  }

  protected limparFiltros(): void {
    this.busca.set('');
    this.filiais.set([]);
    this.departamentos.set([]);
  }

  protected abrir(a: Aprovador): void {
    this.regraAberta.set(null);
    this.idAberto.set(a.idUsuario);
  }

  protected editarRegra(r: Alcada): void {
    this.valorEdicao.set(formatarDecimal(r.valor));
    this.ativaEdicao.set(r.ativo);
    this.editando.set(r);
  }

  protected formatarEdicao(): void {
    const valor = this.valorEditado();
    if (valor !== null && !Number.isNaN(valor)) this.valorEdicao.set(formatarDecimal(valor));
  }

  protected detalheAprovador(id: number, quantidade?: number): string {
    const extra = this.extras().get(id);
    const alcadas = quantidade === undefined ? '' : `${quantidade} ${quantidade === 1 ? 'alçada' : 'alçadas'}`;
    return [extra?.login, extra?.cargo, alcadas].filter(Boolean).join(' · ');
  }

  protected async alternarRegra(r: Alcada): Promise<void> {
    try {
      await this.servico.alterarSituacao(r.id, !r.ativo);
      this.avisos.sucesso(r.ativo ? 'Alçada inativada' : 'Alçada ativada');
      await this.recarregar();
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected menorValor(a: Aprovador): number {
    return Math.min(...a.regras.map(r => r.valor));
  }

  protected replicar(r: Alcada): void {
    this.novaAlcada(r.idUsuario);
    this.molde.set(r);
    this.novosDepartamentos.set([String(r.idDepartamento)]);
    this.novasFiliais.set([String(r.idFilial)]);
    this.novoValor.set(formatarDecimal(r.valor));
  }

  protected async excluir(): Promise<void> {
    const r = this.excluindo();
    if (!r) return;
    this.excluindoAgora.set(true);
    try {
      await this.servico.excluir(r.id);
      this.avisos.sucesso('Alçada excluída');
      this.excluindo.set(null);
      this.editando.set(null);
      this.regraAberta.set(null);
      await this.recarregar();
      if (!this.lista().some(x => x.idUsuario === r.idUsuario)) this.idAberto.set(null);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.excluindoAgora.set(false);
    }
  }

  protected async salvarEdicao(): Promise<void> {
    const r = this.editando();
    if (!r || !this.mudancas().length) return;
    const valor = this.valorEditado();
    if (valor === null || Number.isNaN(valor) || valor <= 0) {
      this.avisos.info('Informe um valor maior que zero, como 15.000,00.');
      return;
    }
    this.salvandoEdicao.set(true);
    try {
      if (valor !== r.valor) await this.servico.editarValor(r.id, valor);
      if (this.ativaEdicao() !== r.ativo) await this.servico.alterarSituacao(r.id, this.ativaEdicao());
      this.avisos.sucesso('Alçada atualizada');
      this.editando.set(null);
      await this.recarregar();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvandoEdicao.set(false);
    }
  }

  protected novaAlcada(idUsuario: number | null = null): void {
    this.molde.set(null);
    this.novoAprovador.set(idUsuario);
    this.novosDepartamentos.set([]);
    this.novasFiliais.set([]);
    this.novoValor.set('');
    this.novaAtiva.set(true);
    this.substituir.set(true);
    this.revisado.set(false);
    this.tentou.set(false);
    this.criando.set(true);
  }

  protected escolherRapido(valor: number): void {
    this.novoValor.set(formatarDecimal(valor));
  }

  protected formatarNovoValor(): void {
    const valor = this.valorNovo();
    if (valor !== null && !Number.isNaN(valor)) this.novoValor.set(formatarDecimal(valor));
  }

  protected async criar(): Promise<void> {
    this.tentou.set(true);
    if (this.faltando().length) {
      this.avisos.info(`Falta ${this.faltando().join(', ')}.`);
      return;
    }
    this.enviando.set(true);
    try {
      const idUsuario = this.novoAprovador()!;
      const r = await this.servico.criarLote({
        idUsuario,
        departamentos: this.novosDepartamentos().map(Number),
        filiais: this.novasFiliais().map(Number),
        valor: this.valorNovo()!,
        ativo: this.novaAtiva(),
        substituir: this.substituir(),
      });
      const partes = [r.criadas ? `${r.criadas} ${r.criadas === 1 ? 'criada' : 'criadas'}` : '', r.atualizadas ? `${r.atualizadas} ${r.atualizadas === 1 ? 'atualizada' : 'atualizadas'}` : '', r.mantidas ? `${r.mantidas} ${r.mantidas === 1 ? 'mantida' : 'mantidas'}` : ''].filter(Boolean);
      this.avisos.sucesso(`Alçadas: ${partes.join(', ')}.`);
      this.criando.set(false);
      await this.recarregar();
      this.idAberto.set(idUsuario);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  private async recarregar(): Promise<void> {
    this.lista.set(await this.servico.listar());
  }
}
