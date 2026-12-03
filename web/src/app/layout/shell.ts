import { NgTemplateOutlet } from '@angular/common';
import { ApplicationRef, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AparenciaService } from '../core/aparencia';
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
  private espera?: ReturnType<typeof setTimeout>;

  constructor() {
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
    this.fecharConta();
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
      this.fecharMenu();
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
      if (this.contaAberta()) this.fecharConta(true);
      else if (this.menuAberto() && !this.buscaAberta() && !this.config() && !this.fotoAberta() && !this.personalizarAberto() && !this.senhaAberta()) this.fecharMenu();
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

  protected fecharMenu(): void {
    this.menuAberto.set(false);
    this.fecharConta();
  }

  private recolherSeFora(): void {
    const el = this.lateral()?.nativeElement;
    if (this.modoMenu() === 'recolhido' && !this.ehMovel() && this.expandido() && el && !el.matches(':hover')) this.passar(false);
  }

  protected passar(dentro: boolean, evento?: PointerEvent): void {
    if (evento?.pointerType === 'touch' || this.ehMovel()) return;
    clearTimeout(this.espera);
    if (!dentro && this.contaAberta()) return;
    if (this.fixo() || this.reduzido() || dentro === this.expandido()) return;
    this.espera = setTimeout(() => this.expandido.set(dentro), dentro ? 140 : 260);
  }

  protected sairFoco(evento: FocusEvent): void {
    const lateral = evento.currentTarget as HTMLElement;
    if (!lateral.contains(evento.relatedTarget as Node | null)) this.passar(false);
  }

  protected grupoAberto(grupo: { grupo: string; itens: { url: string }[] }): boolean {
    return !this.fechados().includes(grupo.grupo) || grupo.itens.some(i => this.url().startsWith(i.url));
  }

  protected alternarGrupo(grupo: string): void {
    const abrindo = this.fechados().includes(grupo);
    const outros = this.auth.menu().map(g => g.grupo).filter(g => g !== grupo);
    this.fechados.update(l => (abrindo ? (this.aparencia.atual().variasPastas ? l.filter(g => g !== grupo) : outros) : [...l, grupo]));
    gravar(CHAVE_GRUPOS, JSON.stringify(this.fechados()));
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

  protected pastaAberta(grupo: string, pasta: { nome: string; itens: { url: string }[] }): boolean {
    return this.pastasAbertas().includes(`${grupo}/${pasta.nome}`) || this.contemAtivo(pasta.itens);
  }

  protected alternarPasta(grupo: string, nome: string): void {
    const chave = `${grupo}/${nome}`;
    this.pastasAbertas.update(l => (l.includes(chave) ? l.filter(x => x !== chave) : [...l, chave]));
    gravar(CHAVE_PASTAS, JSON.stringify(this.pastasAbertas()));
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

  protected iniciarArrasto(evento: DragEvent, id: number): void {
    evento.dataTransfer?.setData('text/plain', String(id));
    if (evento.dataTransfer) evento.dataTransfer.effectAllowed = 'move';
    this.arrastando.set(id);
  }

  protected sobreItem(evento: DragEvent, grupo: string, id: number): void {
    const arrastado = this.arrastando();
    if (arrastado === null || !this.grupoDe(arrastado, grupo) || this.pastaDe(arrastado) !== this.pastaDe(id)) return;
    evento.preventDefault();
    this.soltarAntes.set(id);
  }

  protected soltarItem(evento: DragEvent, grupo: string): void {
    evento.preventDefault();
    const id = this.arrastando();
    const antes = this.soltarAntes();
    const g = this.auth.menu().find(x => x.grupo === grupo);
    if (id !== null && antes !== null && g && id !== antes) {
      const ids = this.itensDe(g).map(i => i.idModulo).filter(i => i !== id);
      ids.splice(ids.indexOf(antes), 0, id);
      const outros = this.ordem().filter(i => !ids.includes(i));
      this.animar(() => this.ordem.set([...outros, ...ids]));
      this.salvarMenu();
    }
    this.terminarArrasto();
  }

  protected terminarArrasto(): void {
    this.arrastando.set(null);
    this.soltarAntes.set(null);
  }

  private pastaDe(id: number): string | null {
    return this.auth.menu().flatMap(g => g.itens).find(i => i.idModulo === id)?.pasta ?? null;
  }

  private grupoDe(id: number, grupo: string): boolean {
    return this.auth.menu().find(g => g.grupo === grupo)?.itens.some(i => i.idModulo === id) ?? false;
  }

  private salvarMenu(): void {
    this.preferencias.gravar(CHAVE_MENU, { ocultos: this.ocultos(), ordem: this.ordem() });
  }

  private animar(mudar: () => void): void {
    if ('startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('sem-animacao')) {
      document.startViewTransition(() => {
        mudar();
        this.app.tick();
      }).ready.catch(() => {});
    } else mudar();
  }
}
