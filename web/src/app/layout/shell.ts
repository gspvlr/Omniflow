import { NgTemplateOutlet } from '@angular/common';
import { ApplicationRef, Component, computed, DestroyRef, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AparenciaService, caixaSemZoom } from '../core/aparencia';
import { AuthService } from '../core/auth';
import { MenuService } from '../core/menu';
import { PerfilService, urlCapa } from '../core/perfil';
import { PersonalizarPerfil } from './personalizar-perfil';
import { PreferenciasService } from '../core/preferencias';
import { TemaService } from '../core/tema';
import { formatarTelefone, iniciais } from '../shared/formatos';
import { Icone, iconeModulo, NomeIcone } from '../shared/icone';
import { Marca } from '../shared/marca';
import { AlterarSenha } from './alterar-senha';
import { CHAVE_PAGINA_INICIAL, Configuracoes, SecaoConfig } from './configuracoes';
import { BuscaTela } from './busca-tela';
import { Chat } from './chat';
import { FotoPerfil } from './foto-perfil';
import { Dialogo } from '../shared/dialogo';
import { Notificacoes } from './notificacoes';
import { TrilhaTopo } from './trilha-topo';
import { Medalha } from '../shared/medalha';
import { InsigniasService, MedalhaPerfil, MEDALHAS_NO_MENU, MinhaInsignia } from '../core/insignias';
import { CheckIn } from './checkin';
import { InsigniaNova } from './insignia-nova';
import { PreviaMedalha } from './previa-medalha';
import { NovaSolicitacao } from '../paginas/solicitacoes/nova-solicitacao';
import { novaSolicitacaoAberta } from '../paginas/solicitacoes/abrir-nova';
import { AprovacoesService } from '../paginas/aprovacoes/aprovacoes.service';

const CHAVE_GRUPOS = 'omniflow.menu.grupos';
const CHAVE_MENU = 'menu.v1';
const CHAVE_PASTAS = 'omniflow.menu.pastas';
const ICONES_CATEGORIA: Record<string, NomeIcone> = { Compras: 'carrinho', Cadastros: 'grade' };

type ItemMenu = { idModulo: number; url: string; pasta?: string | null };

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor);
  } catch {}
}

function lerLista(chave: string): string[] {
  try {
    const lista = JSON.parse(ler(chave) ?? '[]');
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

@Component({
  selector: 'of-shell',
  imports: [NgTemplateOutlet, RouterOutlet, RouterLink, RouterLinkActive, Marca, AlterarSenha, Icone, FotoPerfil, Configuracoes, BuscaTela, Chat, Dialogo, NovaSolicitacao, Medalha, Notificacoes, TrilhaTopo, CheckIn, InsigniaNova, PreviaMedalha, PersonalizarPerfil],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  host: { '(document:keydown)': 'atalho($event)' },
})
export class Shell {
  protected readonly novaAberta = novaSolicitacaoAberta;
  protected readonly insignias = inject(InsigniasService);
  protected readonly novasParaMostrar = signal<MinhaInsignia[]>([]);
  protected readonly previa = signal<MedalhaPerfil | null>(null);
  protected readonly faixaAberta = signal(false);
  protected readonly medalhasNoMenu = MEDALHAS_NO_MENU;
  private readonly checkin = viewChild(CheckIn);
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);
  protected readonly perfil = inject(PerfilService);
  private readonly menu = inject(MenuService);
  private readonly aparencia = inject(AparenciaService);
  private readonly router = inject(Router);
  protected readonly ehMovel = signal(typeof matchMedia !== 'undefined' && matchMedia('(max-width: 900px)').matches);
  protected readonly menuAberto = signal(false);
  protected readonly contaAberta = signal(false);
  protected readonly senhaAberta = signal(false);
  protected readonly fotoAberta = signal(false);
  protected readonly personalizarAberto = signal(false);
  protected readonly urlCapa = urlCapa;
  protected readonly config = signal<SecaoConfig | null>(null);
  protected readonly buscaAberta = signal(false);
  protected readonly editando = signal(false);
  protected readonly ocultos = signal<number[]>([]);
  private readonly ordem = signal<number[]>([]);
  protected readonly arrastando = signal<number | null>(null);
  protected readonly soltarAntes = signal<number | null>(null);
  protected readonly emTeclado = signal<{ id: number; modulo: string; anterior: number[] } | null>(null);
  protected readonly anuncio = signal('');
  private reposicionando = false;
  private readonly preferencias = inject(PreferenciasService);
  private readonly app = inject(ApplicationRef);
  private readonly aprovacoes = inject(AprovacoesService);
  protected readonly modoMenu = this.menu.modo;
  protected readonly fixo = this.menu.fixo;
  protected readonly reduzido = this.menu.reduzido;
  protected readonly telefone = formatarTelefone;
  protected readonly iniciais = iniciais;
  protected readonly ondeTrabalha = computed(() => {
    const p = this.perfil.perfil();
    return [p?.departamento, p?.filial].filter(Boolean).join(' · ');
  });
  protected readonly expandido = signal(false);
  protected readonly compacto = computed(() => !this.ehMovel() && !this.fixo() && !this.expandido() && !this.menuAberto());
  protected readonly dicaLogo = computed(() => {
    if (this.ehMovel()) return null;
    if (this.modoMenu() === 'fixo') return 'Fixar reduzida\nCtrl + B';
    if (this.modoMenu() === 'reduzido') return 'Fixar estendida\nCtrl + B';
    return this.expandido() ? 'Fixar estendida\nCtrl + B' : 'Fixar reduzida\nCtrl + B';
  });
  protected readonly rotuloLogo = computed(() => {
    if (this.ehMovel()) return 'Fechar menu';
    if (this.modoMenu() === 'fixo') return 'Fixar menu reduzido (Ctrl + B)';
    if (this.modoMenu() === 'reduzido') return 'Fixar menu estendido (Ctrl + B)';
    return this.expandido() ? 'Fixar menu estendido (Ctrl + B)' : 'Fixar menu reduzido (Ctrl + B)';
  });
  protected readonly fechados = signal(lerLista(CHAVE_GRUPOS));
  protected readonly pastasAbertas = signal(lerLista(CHAVE_PASTAS));
  protected ativoOpcoes(url: string) {
    return { paths: url === '/solicitacoes' ? 'exact' : 'subset', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' } as const;
  }

  private readonly url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });
  private readonly lateral = viewChild<ElementRef<HTMLElement>>('lateral');
  private readonly botaoConta = viewChild<ElementRef<HTMLElement>>('botaoConta');
  private readonly botaoAbrir = viewChild<ElementRef<HTMLElement>>('botaoAbrir');
  private readonly telaAtual = computed(() => {
    const atual = this.url().split(/[?#]/)[0];
    return this.auth.menu()
      .flatMap(g => g.itens.map(i => ({ grupo: g.grupo, pasta: i.pasta ?? null, url: i.url })))
      .filter(i => atual === i.url || atual.startsWith(i.url + '/'))
      .sort((a, b) => b.url.length - a.url.length)[0];
  });
  private readonly grupoAtual = computed(() => this.telaAtual()?.grupo ?? null);
  private readonly pastaAtual = computed(() => {
    const tela = this.telaAtual();
    return tela?.pasta ? `${tela.grupo}/${tela.pasta}` : null;
  });
  private espera?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const grupo = this.grupoAtual();
      if (grupo) untracked(() => this.abrirGrupo(grupo));
    });
    effect(() => {
      const pasta = this.pastaAtual();
      if (pasta) untracked(() => this.abrirPasta(pasta));
    });
    const destruir = inject(DestroyRef);
    if (typeof matchMedia !== 'undefined') {
      const mq = matchMedia('(max-width: 900px)');
      const aoMudar = (e: MediaQueryListEvent) => {
        this.ehMovel.set(e.matches);
        if (!e.matches) this.menuAberto.set(false);
        else this.expandido.set(false);
      };
      mq.addEventListener('change', aoMudar);
      destruir.onDestroy(() => mq.removeEventListener('change', aoMudar));
    }
    destruir.onDestroy(() => clearTimeout(this.espera));
    this.iniciarInsignias();
    this.perfil.carregarCapa();
    this.contarAprovacoes();
    const relogio = setInterval(() => this.contarAprovacoes(), 60000);
    destruir.onDestroy(() => clearInterval(relogio));
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
      const tela = this.router.url.split(/[?#]/)[0].replace(/\/\d+(?=\/|$)/g, '/{id}').toLowerCase();
      if (tela && tela !== '/') this.insignias.uso('TELA', tela).then(n => { if (n) this.mostrarNovas(); });
    });

    this.preferencias.lerJson<{ ocultos?: number[]; ordem?: number[] }>(CHAVE_MENU).then(m => {
      this.ocultos.set(Array.isArray(m?.ocultos) ? m!.ocultos! : []);
      this.ordem.set(Array.isArray(m?.ordem) ? m!.ordem! : []);
    });
    if (this.router.url === '/') {
      this.preferencias.ler(CHAVE_PAGINA_INICIAL).then(url => {
        if (url && url !== '/' && url.startsWith('/') && !url.startsWith('//') && this.router.url === '/') this.router.navigateByUrl(url);
      });
    }
  }

  private async contarAprovacoes(): Promise<void> {
    if (!this.auth.menu().some(g => g.itens.some(i => i.url === '/aprovacoes'))) return;
    await this.aprovacoes.contar();
  }

  protected selo(url: string): number {
    return url === '/aprovacoes' ? this.aprovacoes.contagem() : 0;
  }

  protected pendentes(itens: { idModulo: number; url: string }[]): number {
    return itens.filter(i => !this.ocultos().includes(i.idModulo)).reduce((soma, i) => soma + this.selo(i.url), 0);
  }

  private async iniciarInsignias(): Promise<void> {
    await this.insignias.conferir().catch(() => 0);
    await Promise.all([this.insignias.carregarPerfil(), this.mostrarNovas()]);
    setTimeout(() => this.checkin()?.iniciar().catch(() => {}));
  }

  private async mostrarNovas(): Promise<void> {
    const minhas = await this.insignias.carregarMinhas().catch(() => []);
    const novas = minhas.filter(m => m.nova);
    if (novas.length && !this.novasParaMostrar().length) this.novasParaMostrar.set(novas);
  }

  protected alternarTema(): void {
    this.tema.alternar();
    this.insignias.uso('APARENCIA', 'tema').then(n => { if (n) this.mostrarNovas(); });
  }

  protected abrirConquistas(): void {
    this.fecharMenu();
    this.router.navigateByUrl('/minhas-conquistas');
  }

  protected abrirConfig(secao: SecaoConfig): void {
    this.fecharMenu();
    this.config.set(secao);
  }

  protected abrirBusca(): void {
    this.fecharMenu();
    this.buscaAberta.set(true);
  }

  protected abrirPersonalizar(): void {
    this.fecharConta();
    this.fecharMenu();
    this.personalizarAberto.set(true);
  }

  protected abrirFoto(): void {
    this.fecharMenu();
    this.fotoAberta.set(true);
  }

  protected alternarLogo(): void {
    if (this.ehMovel()) {
      this.fecharGaveta();
      return;
    }
    clearTimeout(this.espera);
    this.fecharConta();
    if (this.modoMenu() === 'recolhido') {
      this.menu.definirModo(this.expandido() ? 'fixo' : 'reduzido');
    } else {
      this.menu.alternar();
    }
    this.expandido.set(false);
  }

  protected atalho(evento: KeyboardEvent): void {
    if (evento.key === 'Escape') {
      if (this.previa()) return;
      if (this.contaAberta()) this.fecharConta(true);
      else if (this.reduzido() && this.expandido()) this.expandido.set(false);
      else if (this.menuAberto() && !this.buscaAberta() && !this.config() && !this.fotoAberta() && !this.personalizarAberto() && !this.senhaAberta()) this.fecharGaveta();
      return;
    }
    if (!(evento.ctrlKey || evento.metaKey) || evento.altKey || evento.shiftKey) return;
    const tecla = evento.key.toLowerCase();
    if (tecla === 'k') {
      evento.preventDefault();
      this.abrirBusca();
    } else if (tecla === 'b' && !this.ehMovel()) {
      evento.preventDefault();
      this.alternarLogo();
    }
  }

  protected abrirConta(): void {
    const abrir = !this.contaAberta();
    this.contaAberta.set(abrir);
    if (abrir) {
      clearTimeout(this.espera);
      if (this.modoMenu() === 'recolhido' && !this.ehMovel()) this.expandido.set(true);
      this.perfil.carregar().catch(() => {});
    } else {
      this.recolherSeFora();
    }
  }

  protected fecharConta(focarBotao = false): void {
    if (!this.contaAberta()) return;
    this.contaAberta.set(false);
    if (focarBotao) this.botaoConta()?.nativeElement.focus();
    else this.recolherSeFora();
  }

  protected abrirGaveta(): void {
    this.menuAberto.set(true);
    setTimeout(() => this.lateral()?.nativeElement.querySelector('button')?.focus(), 50);
  }

  protected fecharGaveta(): void {
    this.fecharMenu();
    setTimeout(() => this.botaoAbrir()?.nativeElement.focus(), 50);
  }

  protected fecharMenu(): void {
    this.menuAberto.set(false);
    if (this.reduzido()) this.expandido.set(false);
    this.fecharConta();
  }

  private recolherSeFora(): void {
    const el = this.lateral()?.nativeElement;
    if (this.expandido() && el && !el.matches(':hover')) this.passar(false);
  }

  protected passar(dentro: boolean, evento?: PointerEvent): void {
    if (evento?.pointerType === 'touch' || this.ehMovel()) return;
    clearTimeout(this.espera);
    if (!dentro && this.contaAberta()) return;
    if (this.fixo() || (dentro && this.reduzido()) || dentro === this.expandido()) return;
    this.espera = setTimeout(() => this.expandido.set(dentro), dentro ? 140 : 260);
  }

  protected focar(evento: FocusEvent): void {
    if ((evento.target as HTMLElement).matches(':focus-visible')) this.passar(true);
  }

  protected sairFoco(evento: FocusEvent): void {
    const lateral = evento.currentTarget as HTMLElement;
    if (!lateral.contains(evento.relatedTarget as Node | null)) this.passar(false);
  }

  protected grupoAberto(grupo: string): boolean {
    return !this.fechados().includes(grupo);
  }

  protected vazio(grupo: { itens: ItemMenu[] }): boolean {
    return !this.editando() && grupo.itens.every(i => this.ocultos().includes(i.idModulo));
  }

  protected abrirCategoria(grupo: string): void {
    clearTimeout(this.espera);
    this.expandido.set(true);
    this.abrirGrupo(grupo);
  }

  protected alternarGrupo(grupo: string): void {
    if (this.grupoAberto(grupo)) this.gravarFechados([...this.fechados(), grupo]);
    else this.abrirGrupo(grupo);
  }

  private abrirGrupo(grupo: string): void {
    if (this.grupoAberto(grupo)) return;
    const outros = this.auth.menu().map(g => g.grupo).filter(g => g !== grupo);
    this.gravarFechados(this.aparencia.atual().variasPastas ? this.fechados().filter(g => g !== grupo) : outros);
  }

  private gravarFechados(fechados: string[]): void {
    this.fechados.set(fechados);
    gravar(CHAVE_GRUPOS, JSON.stringify(fechados));
  }

  protected readonly icone = iconeModulo;

  protected iconeCategoria(grupo: string): NomeIcone {
    return ICONES_CATEGORIA[grupo] ?? 'pasta';
  }

  protected contemAtivo(itens: { url: string }[]): boolean {
    const atual = this.url().split('?')[0];
    return itens.some(i => (i.url === '/solicitacoes' ? atual === i.url : atual.startsWith(i.url)));
  }

  protected soltos<T extends ItemMenu>(grupo: { itens: T[] }): T[] {
    return this.itensDe(grupo).filter(i => !i.pasta);
  }

  protected pastas<T extends ItemMenu>(grupo: { itens: T[] }): { nome: string; itens: T[] }[] {
    const itens = this.itensDe(grupo).filter(i => i.pasta && (this.editando() || !this.ocultos().includes(i.idModulo)));
    return [...new Set(itens.map(i => i.pasta!))].map(nome => ({ nome, itens: itens.filter(i => i.pasta === nome) }));
  }

  protected pastaAberta(grupo: string, nome: string): boolean {
    return this.pastasAbertas().includes(`${grupo}/${nome}`);
  }

  protected alternarPasta(grupo: string, nome: string): void {
    const chave = `${grupo}/${nome}`;
    if (this.pastaAberta(grupo, nome)) this.gravarPastas(this.pastasAbertas().filter(x => x !== chave));
    else this.abrirPasta(chave);
  }

  private abrirPasta(chave: string): void {
    if (!this.pastasAbertas().includes(chave)) this.gravarPastas([...this.pastasAbertas(), chave]);
  }

  private gravarPastas(pastas: string[]): void {
    this.pastasAbertas.set(pastas);
    gravar(CHAVE_PASTAS, JSON.stringify(pastas));
  }

  protected itensDe<T extends { idModulo: number }>(grupo: { itens: T[] }): T[] {
    const ordem = this.ordem();
    const posicao = (id: number) => (ordem.includes(id) ? ordem.indexOf(id) : 1000 + id);
    return [...grupo.itens].sort((a, b) => posicao(a.idModulo) - posicao(b.idModulo));
  }

  protected alternarOculto(id: number): void {
    this.ocultos.update(l => (l.includes(id) ? l.filter(i => i !== id) : [...l, id]));
    this.salvarMenu();
  }

  protected restaurarMenu(): void {
    this.animar(() => {
      this.ocultos.set([]);
      this.ordem.set([]);
    });
    this.preferencias.gravar(CHAVE_MENU, null);
  }

  protected pegar(evento: PointerEvent, grupo: string, id: number): void {
    const origem = evento.target as HTMLElement;
    if (evento.button !== 0 || origem.closest('.shl-olho, .shl-mover') || (evento.pointerType === 'touch' && !origem.closest('.shl-alca'))) return;
    evento.preventDefault();
    this.soltarTeclado();
    const linha = evento.currentTarget as HTMLElement;
    const nav = linha.closest<HTMLElement>('.shl-nav')!;
    const inicio = evento.clientY;
    const mover = (e: PointerEvent) => {
      if (this.arrastando() === null && Math.abs(e.clientY - inicio) < 5) return;
      this.arrastando.set(id);
      const limite = nav.getBoundingClientRect();
      if (e.clientY < limite.top + 28) nav.scrollTop -= 10;
      else if (e.clientY > limite.bottom - 28) nav.scrollTop += 10;
      const alvo = Number(document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-item]')?.dataset['item']);
      this.soltarAntes.set(this.irmaos(grupo, id).includes(alvo) ? alvo : null);
    };
    const encerrar = (e: PointerEvent) => {
      linha.removeEventListener('pointermove', mover);
      linha.removeEventListener('pointerup', encerrar);
      linha.removeEventListener('pointercancel', encerrar);
      const alvo = this.soltarAntes();
      const soltou = e.type === 'pointerup' && this.arrastando() !== null && alvo !== null && alvo !== id;
      this.terminarArrasto();
      if (soltou) {
        this.animar(() => this.reposicionar(grupo, id, alvo));
        this.salvarMenu();
      }
    };
    linha.setPointerCapture(evento.pointerId);
    linha.addEventListener('pointermove', mover);
    linha.addEventListener('pointerup', encerrar);
    linha.addEventListener('pointercancel', encerrar);
  }

  protected teclaAlca(evento: KeyboardEvent, grupo: string, item: { idModulo: number; modulo: string }): void {
    const { idModulo: id, modulo } = item;
    const passo = evento.key === 'ArrowUp' ? -1 : evento.key === 'ArrowDown' ? 1 : 0;
    const confirma = evento.key === 'Enter' || evento.key === ' ';
    const emMovimento = this.emTeclado();
    if (!passo && !confirma && !(evento.key === 'Escape' && emMovimento)) return;
    evento.preventDefault();
    evento.stopPropagation();
    const irmaos = this.irmaos(grupo, id);
    const posicao = (i: number) => `posição ${i + 1} de ${irmaos.length}`;
    if (passo) {
      const destino = irmaos.indexOf(id) + passo;
      if (destino < 0 || destino >= irmaos.length) {
        this.anuncio.set(`${modulo} já está na ${posicao(irmaos.indexOf(id))}`);
        return;
      }
      if (!emMovimento) this.emTeclado.set({ id, modulo, anterior: this.ordem() });
      this.mantendoFoco(id, () => this.reposicionar(grupo, id, irmaos[destino]));
      this.anuncio.set(`${modulo}, ${posicao(destino)}`);
    } else if (!confirma) {
      this.emTeclado.set(null);
      this.mantendoFoco(id, () => this.ordem.set(emMovimento!.anterior));
      this.anuncio.set(`Movimento de ${modulo} cancelado`);
    } else if (emMovimento) {
      this.soltarTeclado();
    } else {
      this.emTeclado.set({ id, modulo, anterior: this.ordem() });
      this.anuncio.set(`${modulo} selecionado, ${posicao(irmaos.indexOf(id))}. Use as setas para mover.`);
    }
  }

  protected soltarTeclado(): void {
    const emMovimento = this.emTeclado();
    if (!emMovimento || this.reposicionando) return;
    this.emTeclado.set(null);
    const g = this.auth.menu().find(x => x.itens.some(i => i.idModulo === emMovimento.id));
    if (!g) return;
    const irmaos = this.irmaos(g.grupo, emMovimento.id);
    this.anuncio.set(`${emMovimento.modulo} solto na posição ${irmaos.indexOf(emMovimento.id) + 1} de ${irmaos.length}`);
    this.salvarMenu();
  }

  private mantendoFoco(id: number, mudar: () => void): void {
    this.reposicionando = true;
    this.animar(mudar);
    this.lateral()?.nativeElement.querySelector<HTMLElement>(`[data-alca="${id}"]`)?.focus();
    this.reposicionando = false;
  }

  protected moverItem(grupo: string, id: number, passo: -1 | 1): void {
    const irmaos = this.irmaos(grupo, id);
    const destino = irmaos.indexOf(id) + passo;
    if (destino < 0 || destino >= irmaos.length) return;
    this.animar(() => this.reposicionar(grupo, id, irmaos[destino]));
    this.salvarMenu();
  }

  private irmaos(grupo: string, id: number): number[] {
    const g = this.auth.menu().find(x => x.grupo === grupo);
    if (!g?.itens.some(i => i.idModulo === id)) return [];
    const pasta = g.itens.find(i => i.idModulo === id)!.pasta ?? null;
    return this.itensDe(g).filter(i => (i.pasta ?? null) === pasta).map(i => i.idModulo);
  }

  private reposicionar(grupo: string, id: number, alvo: number): void {
    const g = this.auth.menu().find(x => x.grupo === grupo)!;
    const todos = this.itensDe(g).map(i => i.idModulo);
    const ids = todos.filter(i => i !== id);
    ids.splice(todos.indexOf(alvo), 0, id);
    this.ordem.set([...this.ordem().filter(i => !ids.includes(i)), ...ids]);
  }

  protected marca(grupo: string, id: number): number {
    const arrastado = this.arrastando();
    if (arrastado === null || arrastado === id || this.soltarAntes() !== id) return 0;
    const g = this.auth.menu().find(x => x.grupo === grupo);
    const ids = g ? this.itensDe(g).map(i => i.idModulo) : [];
    return ids.indexOf(arrastado) < ids.indexOf(id) ? 1 : -1;
  }

  protected terminarArrasto(): void {
    this.arrastando.set(null);
    this.soltarAntes.set(null);
  }

  private salvarMenu(): void {
    this.preferencias.gravar(CHAVE_MENU, { ocultos: this.ocultos(), ordem: this.ordem() });
  }

  private animar(mudar: () => void): void {
    const itens = () => [...(this.lateral()?.nativeElement.querySelectorAll<HTMLElement>('[data-item]') ?? [])];
    const antes = new Map(itens().map(e => [e.dataset['item'], caixaSemZoom(e).top]));
    mudar();
    this.app.tick();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('sem-animacao')) return;
    for (const e of itens()) {
      const deslocado = (antes.get(e.dataset['item']) ?? caixaSemZoom(e).top) - caixaSemZoom(e).top;
      if (deslocado) e.animate([{ transform: `translateY(${deslocado}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.32, .32, .2, 1)' });
    }
  }
}
