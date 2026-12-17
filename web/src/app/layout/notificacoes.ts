import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Notificacao, NotificacoesService } from '../core/notificacoes';
import { Icone, NomeIcone } from '../shared/icone';

type Situacao = 'pendentes' | 'lidas' | 'todas';

@Component({
  selector: 'of-notificacoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  host: { class: 'ntf-ancora', '(document:keydown.escape)': 'fechar()' },
  template: `
    <button type="button" class="tpo-bt" aria-label="Notificações" [attr.data-dica]="aberto() ? null : 'Notificações'" [attr.aria-expanded]="aberto()"
      (pointerenter)="entrar($event)" (pointerleave)="sair($event)" (click)="clicar()">
      <of-icone nome="sino" />
      @if (servico.pendentes() > 0) { <span class="ntf-ponto" aria-hidden="true"></span> }
    </button>
    @if (aberto()) {
      @if (fixo()) { <span class="ntf-fundo" (click)="fechar()" aria-hidden="true"></span> }
      <div class="ntf-pop" (pointerenter)="entrar($event)" (pointerleave)="sair($event)">
        <section class="ntf" aria-label="Notificações">
          <header class="ntf-cab">
            <div>
              <h2>Notificações</h2>
              @if (servico.pendentes() > 0) { <span>{{ servico.pendentes() === 1 ? '1 pendente' : servico.pendentes() + ' pendentes' }}</span> }
            </div>
            <div class="ntf-cab-acoes">
              @if (servico.pendentes() > 0) {
                <button type="button" class="ntf-link" (click)="servico.marcarTodas()"><of-icone nome="check" /> Marcar lidas</button>
              }
              <button type="button" class="ntf-x" aria-label="Fechar" (click)="fechar()"><of-icone nome="x" /></button>
            </div>
          </header>
          <div class="ntf-ferr">
            @if (servico.lista().length > 5) {
              <label class="ntf-busca">
                <of-icone nome="lupa" />
                <input type="search" placeholder="Buscar por título ou mensagem" [value]="busca()" (input)="busca.set($any($event.target).value); exibidas.set(10)" />
              </label>
            }
            <div class="ntf-abas" role="tablist">
              @for (a of abas; track a.id) {
                <button type="button" role="tab" [class.ntf-on]="situacao() === a.id" [attr.aria-selected]="situacao() === a.id" (click)="situacao.set(a.id); exibidas.set(10)">
                  {{ a.rotulo }} @if (a.id === 'pendentes' && servico.pendentes() > 0) { <b class="num">{{ servico.pendentes() }}</b> }
                </button>
              }
            </div>
          </div>
          <div class="ntf-lista">
            @for (n of filtradas().slice(0, exibidas()); track n.id) {
              <button type="button" class="ntf-item {{ tom(n) }}" [class.ntf-lida]="n.lida" (click)="abrir(n)">
                <span class="ntf-icone"><of-icone [nome]="icone(n)" /></span>
                <span class="ntf-txt">
                  <strong>{{ n.titulo }}</strong>
                  @if (n.mensagem) { <span>{{ n.mensagem }}</span> }
                  <time [attr.datetime]="n.dataCriacao">{{ quando(n.dataCriacao) }}</time>
                </span>
                @if (!n.lida) { <i class="ntf-dot" aria-label="Não lida"></i> }
              </button>
            } @empty {
              @let emDia = situacao() === 'pendentes' && !busca().trim();
              <div class="ntf-vazio"><span><of-icone [nome]="emDia ? 'check' : 'sino-off'" /></span><strong>{{ emDia ? 'Tudo em dia' : 'Nada encontrado' }}</strong></div>
            }
            @if (exibidas() < filtradas().length) {
              <button type="button" class="ntf-link ntf-mais" (click)="exibidas.set(exibidas() + 10)"><of-icone nome="abaixo" /> Mostrar mais {{ restantes() }}</button>
            }
          </div>
        </section>
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: inline-flex; }
    .tpo-bt { position: relative; }
    .ntf-ponto { position: absolute; top: 6px; right: 6px; width: 7px; height: 7px; border-radius: 50%; background: var(--acao); box-shadow: 0 0 0 2px var(--superficie-solida); }
    .ntf-fundo { position: fixed; inset: 0; z-index: 1490; }
    .ntf-pop { position: absolute; top: calc(100% + 10px); right: -8px; z-index: 1500; }
    .ntf-pop::before { content: ''; position: absolute; left: 0; right: 0; top: -12px; height: 12px; }
    .ntf { width: min(420px, calc(100vw / var(--zoom, 1) - 24px)); max-height: min(640px, calc(var(--vvh, 100dvh) - 80px)); display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--borda); border-radius: 18px; background: var(--superficie-solida); box-shadow: var(--sombra-elevada); animation: ntf-in var(--t-2) var(--curva); }
    @keyframes ntf-in { from { opacity: 0; transform: translateY(-4px); } }
    .ntf-cab { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; min-height: 30px; padding: 14px 14px 10px 16px; }
    .ntf-cab-acoes { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; }
    .ntf-x { display: grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font-size: 16px; cursor: pointer; }
    .ntf-x:hover { background: var(--hover); color: var(--tinta); }
    .ntf-cab h2 { margin: 0; font-size: 16px; font-weight: 650; letter-spacing: -.2px; color: var(--tinta); }
    .ntf-cab span { font-size: 12px; color: var(--tinta-2); }
    .ntf-link { display: inline-flex; align-items: center; gap: 6px; flex: none; padding: 4px 6px; border: 0; border-radius: 8px; background: transparent; color: var(--acao); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .ntf-link:hover { background: var(--hover); }
    .ntf-ferr { display: flex; flex-direction: column; gap: 10px; padding: 0 16px 12px; border-bottom: 1px solid var(--borda); }
    .ntf-busca { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 10px; border: 1px solid var(--borda); border-radius: 10px; background: var(--campo-fundo); color: var(--tinta-2); }
    .ntf-busca input { flex: 1; min-width: 0; border: 0; background: transparent; color: var(--tinta); font: inherit; font-size: 13px; outline: none; }
    .ntf-abas { display: flex; gap: 4px; padding: 3px; border-radius: 10px; background: var(--neutro-fundo); }
    .ntf-abas button { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; padding: 4px 6px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer; transition: background-color var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .ntf-abas button:hover { color: var(--tinta); }
    .ntf-abas button.ntf-on { background: var(--superficie-solida); color: var(--tinta); font-weight: 600; box-shadow: 0 1px 3px rgba(0, 0, 0, .1); }
    .ntf-abas b { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: var(--primario); color: var(--primario-texto); font-size: 10.5px; line-height: 18px; }
    .ntf-lista { display: flex; flex-direction: column; padding: 6px; overflow-y: auto; overscroll-behavior: contain; }
    .ntf-item { position: relative; display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 12px 30px 12px 12px; border: 0; border-radius: 12px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; transition: background-color var(--t-2) var(--curva); }
    .ntf-item + .ntf-item::before { content: ''; position: absolute; top: 0; left: 58px; right: 12px; border-top: 1px solid var(--borda); }
    .ntf-item:hover { background: var(--hover); }
    .ntf-item:hover::before, .ntf-item:hover + .ntf-item::before { opacity: 0; }
    .ntf-icone { display: grid; place-items: center; flex: none; width: 34px; height: 34px; border-radius: 50%; background: var(--ciano-fundo); color: var(--acao); font-size: 16px; }
    .ntf-atraso .ntf-icone { background: var(--erro-fundo); color: var(--erro); }
    .ntf-ok .ntf-icone { background: var(--sucesso-fundo); color: var(--sucesso); }
    .ntf-lida .ntf-icone { background: var(--neutro-fundo); color: var(--tinta-2); }
    .ntf-txt { display: flex; flex: 1; flex-direction: column; gap: 3px; min-width: 0; }
    .ntf-txt strong { font-size: 13px; font-weight: 600; line-height: 1.35; color: var(--tinta); overflow-wrap: anywhere; }
    .ntf-txt > span { display: -webkit-box; overflow: hidden; font-size: 12.5px; line-height: 1.45; color: var(--tinta-2); overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .ntf-txt time { margin-top: 2px; font-size: 11.5px; color: var(--tinta-2); }
    .ntf-lida strong { font-weight: 500; color: var(--tinta-2); }
    .ntf-dot { position: absolute; top: 18px; right: 14px; width: 8px; height: 8px; border-radius: 50%; background: var(--acao); }
    .ntf-mais { align-self: center; margin: 4px 0 6px; }
    .ntf-vazio { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 26px 24px 28px; }
    .ntf-vazio > span { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 16px; }
    .ntf-vazio strong { font-size: 13.5px; font-weight: 600; color: var(--tinta-2); }
    @media (max-width: 600px) {
      .ntf-pop { position: fixed; top: calc(54px + env(safe-area-inset-top)); left: 8px; right: 8px; }
      .ntf-pop::before { display: none; }
      .ntf { width: 100%; max-width: none; max-height: calc(var(--vvh, 100dvh) - 66px - env(safe-area-inset-top)); }
      .ntf-cab { padding: 12px 12px 10px; }
      .ntf-ferr { padding: 0 12px 10px; }
    }
    @media (prefers-reduced-motion: reduce) { .ntf { animation: none; } }
  `,
})
export class Notificacoes {
  protected readonly servico = inject(NotificacoesService);
  private readonly router = inject(Router);
  protected readonly abas: { id: Situacao; rotulo: string }[] = [
    { id: 'pendentes', rotulo: 'Pendentes' },
    { id: 'lidas', rotulo: 'Lidas' },
    { id: 'todas', rotulo: 'Todas' },
  ];
  protected readonly aberto = signal(false);
  protected readonly fixo = signal(false);
  protected readonly situacao = signal<Situacao>('pendentes');
  protected readonly busca = signal('');
  protected readonly exibidas = signal(10);
  private espera = 0;

  protected readonly filtradas = computed(() => {
    const termo = this.busca().trim().toLowerCase();
    return this.servico.lista().filter(n =>
      (this.situacao() === 'todas' || n.lida === (this.situacao() === 'lidas')) &&
      (!termo || n.titulo.toLowerCase().includes(termo) || (n.mensagem ?? '').toLowerCase().includes(termo)));
  });
  protected readonly restantes = computed(() => Math.min(10, this.filtradas().length - this.exibidas()));

  constructor() {
    this.servico.acompanhar();
  }

  protected entrar(e?: PointerEvent): void {
    if (e?.pointerType === 'touch') return;
    clearTimeout(this.espera);
    if (!this.aberto()) {
      this.espera = window.setTimeout(() => this.aberto.set(true), 180);
    }
  }

  protected sair(e?: PointerEvent): void {
    if (e?.pointerType === 'touch') return;
    clearTimeout(this.espera);
    if (!this.fixo()) this.espera = window.setTimeout(() => this.aberto.set(false), 260);
  }

  protected clicar(): void {
    clearTimeout(this.espera);
    if (this.fixo()) {
      this.fechar();
      return;
    }
    this.fixo.set(true);
    this.aberto.set(true);
    this.servico.carregar();
  }

  protected fechar(): void {
    this.fixo.set(false);
    this.aberto.set(false);
  }

  protected abrir(n: Notificacao): void {
    this.servico.marcarLida(n);
    if (n.link) {
      this.fechar();
      this.router.navigateByUrl(n.link);
    }
  }

  protected tom(n: Notificacao): string {
    const t = n.titulo.toLowerCase();
    return t.includes('reprovad') || t.includes('atras') || t.includes('cancelad') ? 'ntf-atraso' : t.includes('aprovad') || t.includes('recebid') ? 'ntf-ok' : '';
  }

  protected icone(n: Notificacao): NomeIcone {
    const t = `${n.titulo} ${n.link ?? ''}`.toLowerCase();
    return t.includes('ordem') || t.includes(' oc') || t.includes('/ordens') ? 'arquivo' : t.includes('aprova') ? 'balanca' : t.includes('cota') ? 'etiqueta' : 'sino';
  }

  protected quando(data: string): string {
    const d = new Date(data);
    const min = (Date.now() - d.getTime()) / 60000;
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (min >= 0 && min < 1) return 'agora';
    if (min >= 0 && min < 60) return `há ${Math.floor(min)} min`;
    const hoje = new Date();
    if (d.toDateString() === hoje.toDateString()) return `hoje, ${hora}`;
    hoje.setDate(hoje.getDate() - 1);
    if (d.toDateString() === hoje.toDateString()) return `ontem, ${hora}`;
    return `${d.toLocaleDateString('pt-BR')} · ${hora}`;
  }
}
