import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API, AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { PessoasService } from '../../core/pessoas';
import { PessoaOpcao } from '../../core/modelos';
import { Cabecalho } from '../../shared/cabecalho';
import { Dialogo } from '../../shared/dialogo';
import { contem } from '../../shared/filtros/filtros';
import { iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { EstadoCaixa, GrupoArvore, PrmArvore } from './prm-arvore';
import { PrmFiliais } from './prm-filiais';
import { PrmLista } from './prm-lista';

interface ModuloCatalogo { id: number; descricao: string; grupo: string; ordem: number; menu: boolean }
interface FuncaoCatalogo { id: number; idModulo: number; descricao: string; detalhe: string | null }
interface Catalogo { modulos: ModuloCatalogo[]; funcoes: FuncaoCatalogo[]; filiais: { id: number; nome: string }[]; filiaisEditaveis: number[] }
interface PermissoesDoUsuario { modulos: { idFilial: number; idModulo: number }[]; funcoes: number[] }
type Tela = 'usuario' | 'copiar' | 'massa' | 'funcao';
interface Mudanca { tipo: 'g' | 'p' | 'm'; idTela: number; nome: string; grupo: string; pessoas: { id: number; filiais: number[] }[] }

const k = (idFilial: number, idModulo: number) => `${idFilial}:${idModulo}`;
const ESPECIAIS = 'Permissões especiais';

function conjunto(p: PermissoesDoUsuario): Set<string> {
  return new Set(p.modulos.map(x => k(x.idFilial, x.idModulo)));
}

@Component({
  selector: 'of-permissoes',
  imports: [Cabecalho, Icone, Dialogo, PrmLista, PrmArvore, PrmFiliais],
  templateUrl: './permissoes.html',
  styleUrl: './permissoes.css',
})
export class Permissoes implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly avisos = inject(AvisosService);
  private readonly pessoas = inject(PessoasService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly t = input<string>();
  protected readonly iniciais = iniciais;
  protected readonly telas: { id: Tela; rotulo: string; icone: 'usuario' | 'copiar' | 'usuarios' | 'escudo' }[] = [
    { id: 'usuario', rotulo: 'Configurar usuário', icone: 'usuario' },
    { id: 'copiar', rotulo: 'Copiar permissão', icone: 'copiar' },
    { id: 'massa', rotulo: 'Liberar em massa', icone: 'usuarios' },
    { id: 'funcao', rotulo: 'Função', icone: 'escudo' },
  ];
  protected readonly tela = signal<Tela>('usuario');
  protected readonly titulo = computed(() => this.telas.find(t => t.id === this.tela())!.rotulo);
  protected readonly catalogo = signal<Catalogo | null>(null);
  protected readonly usuarios = signal<PessoaOpcao[]>([]);
  protected readonly eu = computed(() => this.auth.usuario()?.id ?? 0);
  protected readonly filiais = computed(() => this.catalogo()?.filiais ?? []);
  protected readonly ocupado = signal(false);
  private readonly cache = new Map<number, PermissoesDoUsuario>();

  protected readonly arvoreTelas = computed<GrupoArvore[]>(() => {
    const c = this.catalogo();
    if (!c) return [];
    const grupo = (m: ModuloCatalogo) => (m.menu ? m.grupo : ESPECIAIS);
    return [...new Set(c.modulos.map(grupo))].map(nome => ({
      id: nome, nome, itens: c.modulos.filter(m => grupo(m) === nome).map(m => ({ id: m.id, nome: m.descricao, detalhe: m.menu ? null : 'não aparece no menu' })),
    }));
  });
  protected readonly arvoreFuncoes = computed<GrupoArvore[]>(() => {
    const c = this.catalogo();
    if (!c) return [];
    return c.modulos.filter(m => c.funcoes.some(f => f.idModulo === m.id)).map(m => ({
      id: String(m.id), nome: m.descricao,
      itens: c.funcoes.filter(f => f.idModulo === m.id).map(f => ({ id: f.id, nome: f.descricao, detalhe: f.detalhe, codigo: String(f.id) })),
    }));
  });

  protected readonly cfgUsuario = signal<number | null>(null);
  protected readonly cfgOrig = signal(new Set<string>());
  protected readonly cfgAtual = signal(new Set<string>());
  protected readonly cfgFuncoes = signal<number[]>([]);
  protected readonly cfgFiliais = signal<number[]>([]);
  protected readonly cfgBusca = signal('');
  protected readonly cfgAbertos = signal(new Set<string>());
  protected readonly cfgFoco = signal<number | null>(null);
  protected readonly cfgSujo = computed(() => this.cfgDiff().length > 0);
  protected readonly cfgDiff = computed(() => {
    const o = this.cfgOrig();
    const a = this.cfgAtual();
    return [...[...a].filter(x => !o.has(x)).map(x => ({ x, tipo: 'g' as const })), ...[...o].filter(x => !a.has(x)).map(x => ({ x, tipo: 'p' as const }))];
  });
  protected readonly cfgEstado = (id: number): EstadoCaixa => this.estadoNasFiliais(this.cfgAtual(), id, this.cfgFiliais());
  protected readonly cfgAlterada = (id: number) => this.filiais().some(f => this.cfgAtual().has(k(f.id, id)) !== this.cfgOrig().has(k(f.id, id)));
  protected readonly cfgPendente = (id: number) => id === this.cfgUsuario() && this.cfgSujo();
  protected readonly cfgSomenteLeitura = computed(() => this.cfgUsuario() === this.eu());
  protected readonly cfgFiliaisDaTela = computed(() => {
    const t = this.cfgFoco();
    if (t === null) return [];
    return this.filiais().map(f => ({
      ...f, liberada: this.cfgAtual().has(k(f.id, t)), mudou: this.cfgAtual().has(k(f.id, t)) !== this.cfgOrig().has(k(f.id, t)), editavel: this.editavel(f.id),
    }));
  });
  protected readonly revisandoCfg = signal(false);

  protected readonly cpOrigem = signal<number | null>(null);
  protected readonly cpDestinos = signal<number[]>([]);
  protected readonly cpSomar = signal(false);
  protected readonly cpCarregados = signal(0);
  protected readonly cpAbertas = signal(new Set<string>());
  protected readonly cpPrevia = computed<Mudanca[]>(() => {
    this.cpCarregados();
    const origem = this.cpOrigem();
    const destinos = this.cpDestinos();
    const c = this.catalogo();
    if (!c || origem === null || !destinos.length || !this.cache.has(origem) || destinos.some(d => !this.cache.has(d))) return [];
    const o = conjunto(this.cache.get(origem)!);
    const linhas: Mudanca[] = [];
    for (const m of c.modulos) {
      const ganhos: { id: number; filiais: number[] }[] = [];
      const perdas: { id: number; filiais: number[] }[] = [];
      const iguais: { id: number; filiais: number[] }[] = [];
      for (const d of destinos) {
        const atual = conjunto(this.cache.get(d)!);
        const novo = this.cpSomar() ? new Set([...atual, ...o]) : o;
        const ganha = this.filiais().filter(f => novo.has(k(f.id, m.id)) && !atual.has(k(f.id, m.id))).map(f => f.id);
        const perde = this.filiais().filter(f => !novo.has(k(f.id, m.id)) && atual.has(k(f.id, m.id))).map(f => f.id);
        const fica = this.filiais().filter(f => novo.has(k(f.id, m.id)) && atual.has(k(f.id, m.id))).map(f => f.id);
        if (ganha.length) ganhos.push({ id: d, filiais: ganha });
        if (perde.length) perdas.push({ id: d, filiais: perde });
        if (!ganha.length && !perde.length && fica.length) iguais.push({ id: d, filiais: fica });
      }
      const grupo = m.menu ? m.grupo : ESPECIAIS;
      if (ganhos.length) linhas.push({ tipo: 'g', idTela: m.id, nome: m.descricao, grupo, pessoas: ganhos });
      if (perdas.length) linhas.push({ tipo: 'p', idTela: m.id, nome: m.descricao, grupo, pessoas: perdas });
      if (!ganhos.length && !perdas.length && iguais.length) linhas.push({ tipo: 'm', idTela: m.id, nome: m.descricao, grupo, pessoas: iguais });
    }
    return linhas;
  });
  protected readonly cpSecoes = computed(() => [
    { titulo: 'Adicionadas', tipo: 'g' as const, linhas: this.cpPrevia().filter(l => l.tipo === 'g') },
    { titulo: 'Removidas', tipo: 'p' as const, linhas: this.cpPrevia().filter(l => l.tipo === 'p') },
    { titulo: 'Permanecem igual', tipo: 'm' as const, linhas: this.cpPrevia().filter(l => l.tipo === 'm') },
  ]);

  protected readonly msSelecionados = signal<number[]>([]);
  protected readonly msLiberar = signal(true);
  protected readonly msTelas = signal(new Set<number>());
  protected readonly msFiliais = signal<number[]>([]);
  protected readonly msBusca = signal('');
  protected readonly msAbertos = signal(new Set<string>());
  protected readonly msEstado = (id: number): EstadoCaixa => (this.msTelas().has(id) ? 'on' : null);
  protected readonly msRevisao = signal<{ id: number; mudam: { tela: string; filiais: number[] }[]; ja: string[] }[] | null>(null);

  protected readonly fnVisao = signal<'usuario' | 'funcao'>('usuario');
  protected readonly fnUsuario = signal<number | null>(null);
  protected readonly fnOrig = signal<number[]>([]);
  protected readonly fnAtual = signal<number[]>([]);
  protected readonly fnModulos = signal<PermissoesDoUsuario['modulos']>([]);
  protected readonly fnBusca = signal('');
  protected readonly fnAbertos = signal(new Set<string>());
  protected readonly fnEstado = (id: number): EstadoCaixa => (this.fnAtual().includes(id) ? 'on' : null);
  protected readonly fnAlterada = (id: number) => this.fnAtual().includes(id) !== this.fnOrig().includes(id);
  protected readonly fnTodos = signal<{ idUsuario: number; idFuncao: number }[]>([]);
  protected readonly fnFuncao = signal<number | null>(null);
  protected readonly fnPessoasOrig = computed(() => new Set(this.fnTodos().filter(x => x.idFuncao === this.fnFuncao()).map(x => x.idUsuario)));
  protected readonly fnPessoas = signal(new Set<number>());
  protected readonly fnBuscaEsq = signal('');
  protected readonly fnBuscaDir = signal('');
  protected readonly fnModuloAberto = signal<string | null>(null);
  protected readonly fnSujo = computed(() => this.fnVisao() === 'usuario'
    ? this.fnAtual().length !== this.fnOrig().length || this.fnAtual().some(f => !this.fnOrig().includes(f))
    : this.fnPessoas().size !== this.fnPessoasOrig().size || [...this.fnPessoas()].some(p => !this.fnPessoasOrig().has(p)));
  protected readonly fnPendente = (id: number) => id === this.fnUsuario() && this.fnSujo();
  protected readonly fnPessoasFiltradas = computed(() => {
    const b = this.fnBuscaDir().trim();
    return this.usuarios().filter(u => !b || contem(`${u.nome} ${u.login}`, b));
  });
  protected readonly revisandoFn = signal(false);

  protected readonly sujo = computed(() => (this.tela() === 'usuario' && this.cfgSujo()) || (this.tela() === 'funcao' && this.fnSujo()));

  async ngOnInit(): Promise<void> {
    const t = this.t() as Tela;
    if (this.telas.some(x => x.id === t)) this.tela.set(t);
    try {
      const [catalogo, usuarios] = await Promise.all([firstValueFrom(this.http.get<Catalogo>(`${API}/permissoes/catalogo`)), this.pessoas.listar()]);
      this.catalogo.set(catalogo);
      this.usuarios.set(usuarios);
      this.cfgFiliais.set(catalogo.filiais.map(f => f.id));
      this.msFiliais.set(catalogo.filiaisEditaveis);
      this.cfgAbertos.set(new Set(this.arvoreTelas().map(g => g.id)));
      this.msAbertos.set(new Set(this.arvoreTelas().map(g => g.id)));
      this.fnAbertos.set(new Set(this.arvoreFuncoes().map(g => g.id)));
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected trocarTela(t: Tela): void {
    if (this.sujo()) {
      this.avisos.info('Salve ou desfaça as alterações antes de trocar de tela.');
      return;
    }
    this.tela.set(t);
    this.router.navigate([], { queryParams: { t }, replaceUrl: true });
    if (t === 'funcao') this.carregarFuncoesDeTodos();
  }

  protected nome(id: number): string {
    return this.usuarios().find(u => u.id === id)?.nome ?? '';
  }

  protected primeiroNome(id: number): string {
    return this.nome(id).split(' ')[0];
  }

  protected nomeTela(id: number): string {
    return this.catalogo()?.modulos.find(m => m.id === id)?.descricao ?? '';
  }

  protected nomeFuncao(id: number): string {
    return this.catalogo()?.funcoes.find(f => f.id === id)?.descricao ?? '';
  }

  protected qtdComFuncao(id: number): number {
    return this.fnTodos().filter(x => x.idFuncao === id).length;
  }

  protected nomeFilial(id: number): string {
    return this.filiais().find(f => f.id === id)?.nome ?? `Filial ${id}`;
  }

  protected textoFiliais(ids: number[]): string {
    return ids.length === this.filiais().length ? 'Todas as filiais' : ids.map(i => this.nomeFilial(i)).join(', ');
  }

  protected editavel(idFilial: number): boolean {
    return (this.catalogo()?.filiaisEditaveis ?? []).includes(idFilial);
  }

  private async permissoes(id: number, recarregar = false): Promise<PermissoesDoUsuario> {
    if (recarregar || !this.cache.has(id)) this.cache.set(id, await firstValueFrom(this.http.get<PermissoesDoUsuario>(`${API}/permissoes/usuarios/${id}`)));
    return this.cache.get(id)!;
  }

  private estadoNasFiliais(atual: Set<string>, id: number, filiais: number[]): EstadoCaixa {
    if (!filiais.length) return null;
    const on = filiais.filter(f => atual.has(k(f, id))).length;
    return on === filiais.length ? 'on' : on ? 'mix' : null;
  }

  protected alternarAberto(sinal: { update(fn: (s: Set<string>) => Set<string>): void }, id: string): void {
    sinal.update(s => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  }

  protected expandirOuRecolher(sinal: { (): Set<string>; set(v: Set<string>): void }, grupos: GrupoArvore[]): void {
    sinal.set(sinal().size === grupos.length ? new Set() : new Set(grupos.map(g => g.id)));
  }

  protected async escolherCfg(id: number): Promise<void> {
    if (this.cfgSujo() && id !== this.cfgUsuario()) {
      this.avisos.info('Salve ou desfaça as alterações antes de trocar de colaborador.');
      return;
    }
    try {
      const p = await this.permissoes(id, true);
      this.cfgUsuario.set(id);
      this.cfgOrig.set(conjunto(p));
      this.cfgAtual.set(conjunto(p));
      this.cfgFuncoes.set(p.funcoes);
      this.cfgFoco.set(null);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  private marcarTelas(ids: number[], marcar: boolean, filiais: number[]): void {
    if (this.cfgSomenteLeitura()) return;
    this.cfgAtual.update(s => {
      const n = new Set(s);
      for (const id of ids) for (const f of filiais.filter(x => this.editavel(x))) marcar ? n.add(k(f, id)) : n.delete(k(f, id));
      return n;
    });
  }

  protected cfgItem(e: { id: number; marcar: boolean }): void {
    this.marcarTelas([e.id], e.marcar, this.cfgFiliais());
    this.cfgFoco.set(e.id);
  }

  protected cfgGrupo(e: { ids: number[]; marcar: boolean }): void {
    this.marcarTelas(e.ids, e.marcar, this.cfgFiliais());
  }

  protected cfgAlternarFilial(idFilial: number): void {
    const t = this.cfgFoco();
    if (t === null || !this.editavel(idFilial) || this.cfgSomenteLeitura()) return;
    this.marcarTelas([t], !this.cfgAtual().has(k(idFilial, t)), [idFilial]);
  }

  protected readonly cfgRevisao = computed(() => {
    const c = this.catalogo();
    if (!c) return [];
    const porTela = new Map<string, { tipo: 'g' | 'p'; id: number; filiais: number[] }>();
    for (const { x, tipo } of this.cfgDiff()) {
      const [f, m] = x.split(':').map(Number);
      const chave = `${tipo}:${m}`;
      if (!porTela.has(chave)) porTela.set(chave, { tipo, id: m, filiais: [] });
      porTela.get(chave)!.filiais.push(f);
    }
    const itens = [...porTela.values()].map(v => {
      const m = c.modulos.find(x => x.id === v.id)!;
      return { ...v, nome: m.descricao, grupo: m.menu ? m.grupo : ESPECIAIS };
    });
    return [...new Set(itens.map(i => i.grupo))].map(grupo => ({ grupo, itens: itens.filter(i => i.grupo === grupo).sort((a, b) => a.nome.localeCompare(b.nome)) }));
  });

  protected desfazer(): void {
    if (this.tela() === 'usuario') this.cfgAtual.set(new Set(this.cfgOrig()));
    else if (this.fnVisao() === 'usuario') this.fnAtual.set([...this.fnOrig()]);
    else this.fnPessoas.set(new Set(this.fnPessoasOrig()));
  }

  protected revisar(): void {
    if (this.tela() === 'usuario') this.revisandoCfg.set(true);
    else this.revisandoFn.set(true);
  }

  protected async salvarCfg(): Promise<void> {
    const id = this.cfgUsuario();
    if (id === null || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const modulos = [...this.cfgAtual()].map(x => {
        const [idFilial, idModulo] = x.split(':').map(Number);
        return { idFilial, idModulo };
      });
      await firstValueFrom(this.http.put(`${API}/permissoes/usuarios/${id}`, { modulos, funcoes: this.cfgFuncoes() }));
      this.cache.set(id, { modulos, funcoes: this.cfgFuncoes() });
      this.cfgOrig.set(new Set(this.cfgAtual()));
      this.revisandoCfg.set(false);
      this.avisos.sucesso(`Permissões de ${this.primeiroNome(id)} salvas`);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async cpEscolherOrigem(id: number): Promise<void> {
    this.cpOrigem.set(this.cpOrigem() === id ? null : id);
    this.cpDestinos.update(l => l.filter(d => d !== id));
    if (this.cpOrigem() !== null) await this.cpGarantir([id]);
  }

  protected async cpAlternarDestino(id: number): Promise<void> {
    this.cpDestinos.update(l => (l.includes(id) ? l.filter(d => d !== id) : [...l, id]));
    await this.cpGarantir([id]);
  }

  private async cpGarantir(ids: number[]): Promise<void> {
    try {
      await Promise.all(ids.map(id => this.permissoes(id)));
      this.cpCarregados.update(n => n + 1);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected cpAlternarAberta(chave: string): void {
    this.cpAbertas.update(s => {
      const n = new Set(s);
      if (!n.delete(chave)) n.add(chave);
      return n;
    });
  }

  protected async copiar(): Promise<void> {
    const origem = this.cpOrigem();
    if (origem === null || !this.cpDestinos().length || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await firstValueFrom(this.http.post(`${API}/permissoes/copiar`, { idOrigem: origem, destinos: this.cpDestinos(), somar: this.cpSomar() }));
      const n = this.cpDestinos().length;
      await Promise.all(this.cpDestinos().map(d => this.permissoes(d, true)));
      this.cpCarregados.update(x => x + 1);
      this.avisos.sucesso(`Permissões de ${this.primeiroNome(origem)} copiadas para ${n} ${n === 1 ? 'pessoa' : 'pessoas'}`);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected msAlternar(id: number): void {
    this.msSelecionados.update(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id]));
  }

  protected msTodos(ids: number[]): void {
    const todos = ids.every(i => this.msSelecionados().includes(i));
    this.msSelecionados.update(l => (todos ? l.filter(x => !ids.includes(x)) : [...new Set([...l, ...ids])]));
  }

  protected msItem(e: { id: number; marcar: boolean }): void {
    this.msTelas.update(s => {
      const n = new Set(s);
      e.marcar ? n.add(e.id) : n.delete(e.id);
      return n;
    });
  }

  protected msGrupo(e: { ids: number[]; marcar: boolean }): void {
    this.msTelas.update(s => {
      const n = new Set(s);
      for (const id of e.ids) e.marcar ? n.add(id) : n.delete(id);
      return n;
    });
  }

  protected async msRevisar(): Promise<void> {
    if (!this.msTelas().size || !this.msFiliais().length) return;
    try {
      const filiais = this.msFiliais().filter(f => this.editavel(f));
      const efeitos = await Promise.all(this.msSelecionados().map(async id => {
        const atual = conjunto(await this.permissoes(id, true));
        const mudam: { tela: string; filiais: number[] }[] = [];
        const ja: string[] = [];
        for (const t of this.msTelas()) {
          const nomeTela = this.catalogo()!.modulos.find(m => m.id === t)!.descricao;
          const fs = filiais.filter(f => atual.has(k(f, t)) !== this.msLiberar());
          if (fs.length) mudam.push({ tela: nomeTela, filiais: fs });
          else ja.push(nomeTela);
        }
        return { id, mudam, ja };
      }));
      this.msRevisao.set(efeitos);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected async msAplicar(): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await firstValueFrom(this.http.post(`${API}/permissoes/massa`, {
        usuarios: this.msSelecionados(), modulos: [...this.msTelas()], filiais: this.msFiliais().filter(f => this.editavel(f)), funcoes: [], liberar: this.msLiberar(),
      }));
      const n = this.msSelecionados().length;
      this.msRevisao.set(null);
      this.msTelas.set(new Set());
      this.avisos.sucesso(`${this.msLiberar() ? 'Liberado' : 'Retirado'} para ${n} ${n === 1 ? 'colaborador' : 'colaboradores'}`);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async carregarFuncoesDeTodos(): Promise<void> {
    try {
      this.fnTodos.set(await firstValueFrom(this.http.get<{ idUsuario: number; idFuncao: number }[]>(`${API}/permissoes/funcoes`)));
      this.fnPessoas.set(new Set(this.fnPessoasOrig()));
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected trocarVisaoFn(v: 'usuario' | 'funcao'): void {
    if (this.fnSujo()) {
      this.avisos.info('Salve ou desfaça as alterações antes de trocar a visão.');
      return;
    }
    this.fnVisao.set(v);
  }

  protected async escolherFnUsuario(id: number): Promise<void> {
    if (this.fnSujo() && id !== this.fnUsuario()) {
      this.avisos.info('Salve ou desfaça as alterações antes de trocar de colaborador.');
      return;
    }
    try {
      const p = await this.permissoes(id, true);
      this.fnUsuario.set(id);
      this.fnOrig.set(p.funcoes);
      this.fnAtual.set([...p.funcoes]);
      this.fnModulos.set(p.modulos);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected fnItem(e: { id: number; marcar: boolean }): void {
    if (this.fnUsuario() === this.eu()) return;
    this.fnAtual.update(l => (e.marcar ? [...new Set([...l, e.id])] : l.filter(x => x !== e.id)));
  }

  protected fnGrupo(e: { ids: number[]; marcar: boolean }): void {
    if (this.fnUsuario() === this.eu()) return;
    this.fnAtual.update(l => (e.marcar ? [...new Set([...l, ...e.ids])] : l.filter(x => !e.ids.includes(x))));
  }

  protected escolherFuncao(id: number): void {
    if (this.fnSujo() && id !== this.fnFuncao()) {
      this.avisos.info('Salve ou desfaça as alterações antes de trocar de função.');
      return;
    }
    this.fnFuncao.set(id);
    this.fnPessoas.set(new Set(this.fnPessoasOrig()));
  }

  protected fnAlternarPessoa(id: number): void {
    if (id === this.eu()) return;
    this.fnPessoas.update(s => {
      const n = new Set(s);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  }

  protected funcoesDoModulo(g: GrupoArvore): GrupoArvore['itens'] {
    const b = this.fnBuscaEsq().trim();
    return g.itens.filter(i => !b || contem(`${i.nome} ${i.codigo}`, b) || contem(g.nome, b));
  }

  protected readonly fnRevisao = computed(() => {
    const c = this.catalogo();
    if (!c) return { ganha: [] as string[], perde: [] as string[] };
    if (this.fnVisao() === 'usuario') {
      const nome = (id: number) => c.funcoes.find(f => f.id === id)?.descricao ?? String(id);
      return { ganha: this.fnAtual().filter(f => !this.fnOrig().includes(f)).map(nome), perde: this.fnOrig().filter(f => !this.fnAtual().includes(f)).map(nome) };
    }
    return {
      ganha: [...this.fnPessoas()].filter(p => !this.fnPessoasOrig().has(p)).map(p => this.nome(p)),
      perde: [...this.fnPessoasOrig()].filter(p => !this.fnPessoas().has(p)).map(p => this.nome(p)),
    };
  });

  protected async salvarFn(): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      if (this.fnVisao() === 'usuario') {
        const id = this.fnUsuario()!;
        await firstValueFrom(this.http.put(`${API}/permissoes/usuarios/${id}`, { modulos: this.fnModulos(), funcoes: this.fnAtual() }));
        this.fnOrig.set([...this.fnAtual()]);
        this.cache.delete(id);
      } else {
        const funcao = this.fnFuncao()!;
        const ganham = [...this.fnPessoas()].filter(p => !this.fnPessoasOrig().has(p));
        const perdem = [...this.fnPessoasOrig()].filter(p => !this.fnPessoas().has(p));
        if (ganham.length) await firstValueFrom(this.http.post(`${API}/permissoes/massa`, { usuarios: ganham, modulos: [], filiais: [], funcoes: [funcao], liberar: true }));
        if (perdem.length) await firstValueFrom(this.http.post(`${API}/permissoes/massa`, { usuarios: perdem, modulos: [], filiais: [], funcoes: [funcao], liberar: false }));
        await this.carregarFuncoesDeTodos();
      }
      this.revisandoFn.set(false);
      this.avisos.sucesso('Funções salvas');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }
}
