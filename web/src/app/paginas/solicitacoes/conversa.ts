import { DatePipe } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, OnInit, output, signal, untracked, viewChild } from '@angular/core';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { Mensagem, Participante, Reacao } from '../../core/modelos';
import { iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { SolicitacoesService } from './solicitacoes.service';

type Item = { tipo: 'dia'; rotulo: string } | { tipo: 'msg'; m: Mensagem; novoAutor: boolean };

const INTERVALO = 8000;
const RAPIDAS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const EMOJIS = [
  { nome: 'Rostos', lista: '😀 😃 😄 😁 😅 😂 🙂 😉 😊 😍 😘 😎 🤔 😐 😴 😮 😢 😭 😡 🤯 🥳 😬 🙄 😇'.split(' ') },
  { nome: 'Gestos', lista: '👍 👎 👏 🙏 🤝 💪 👌 ✌️ 👋 🙌 👀 🫡'.split(' ') },
  { nome: 'Trabalho', lista: '✅ ❌ ⚠️ 📌 📎 📦 🚚 🛒 💰 💳 🧾 📄 📊 📅 ⏰ 📞 ✉️ 🔧 💡 🔒'.split(' ') },
  { nome: 'Símbolos', lista: '❤️ 🔥 ⭐ 🎉 💯 ❗ ❓ ➡️ ⬆️ ⬇️'.split(' ') },
];

interface ReacaoResumo {
  emoji: string;
  n: number;
  minha: boolean;
  nomes: string;
}

function diaDe(data: string): string {
  return new Date(data).toLocaleDateString('sv-SE');
}

@Component({
  selector: 'of-conversa',
  imports: [DatePipe, Icone],
  template: `
    <div class="cnv">
      <div class="cnv-pessoas" aria-label="Na conversa">
        <span class="cnv-pessoas-rotulo">Na conversa</span>
        @for (p of participantes(); track p.id) {
          <span class="cnv-pessoa" [class.cnv-dono]="p.papel === 'Solicitante'" [attr.data-dica]="p.nome + '\n' + p.papel + ' nesta solicitação'">
            <span class="cnv-avatar" aria-hidden="true">{{ iniciais(p.nome) }}</span>
            <span class="cnv-pessoa-nome">{{ primeiroNome(p.nome) }}</span>
            <span class="cnv-papel">{{ p.papel }}</span>
          </span>
        }
      </div>

      <div #lista class="cnv-lista" aria-live="polite">
        @if (!carregado()) {
          <p class="cnv-carregando">Carregando a conversa…</p>
        } @else if (itens().length === 0) {
          <div class="cnv-ola">
            <span class="cnv-ola-icone"><of-icone nome="conversa" /></span>
            <strong>Nenhuma mensagem ainda</strong>
            <span>Combine detalhes aqui. Solicitante, comprador e aprovadores veem tudo o que for escrito nesta conversa.</span>
          </div>
        } @else {
          @for (item of itens(); track item.tipo === 'dia' ? 'd' + item.rotulo : item.m.id) {
            @if (item.tipo === 'dia') {
              <div class="cnv-dia" role="separator"><span>{{ item.rotulo }}</span></div>
            } @else {
              <div class="cnv-msg" [class.cnv-minha]="item.m.minha" [class.cnv-novo]="item.novoAutor">
                @if (!item.m.minha) {
                  @if (item.novoAutor) { <span class="cnv-avatar cnv-avatar-msg" aria-hidden="true">{{ iniciais(item.m.autor) }}</span> }
                  @else { <span class="cnv-avatar-espaco" aria-hidden="true"></span> }
                }
                <div class="cnv-coluna">
                <div class="cnv-balao" [class.cnv-primeira]="item.novoAutor" [class.cnv-citou]="item.m.mencionados.includes(eu())">
                  @if (item.novoAutor && !item.m.minha) { <span class="cnv-autor">{{ item.m.autor }}</span> }
                  <p class="cnv-texto">@for (p of partes(item.m.texto); track $index) {@if (p.m) {<span class="cnv-mencao">{{ p.t }}</span>} @else {<span>{{ p.t }}</span>}}<time class="cnv-hora num" [attr.data-dica]="(item.m.dataCriacao | date: 'EEEE, dd/MM/yyyy') + '\nàs ' + (item.m.dataCriacao | date: 'HH:mm')">{{ item.m.dataCriacao | date: 'HH:mm' }}@if (item.m.minha) { <of-icone class="cnv-check" nome="check" /> }</time></p>
                </div>
                @if (reacoesDe().get(item.m.id); as rs) {
                  <div class="cnv-reacoes">
                    @for (r of rs; track r.emoji) {
                      <button type="button" class="cnv-reacao" [class.cnv-reacao-minha]="r.minha" [attr.data-dica]="r.nomes" [attr.aria-label]="r.emoji + ' de ' + r.nomes" (click)="reagir(item.m.id, r.emoji)">{{ r.emoji }} <b class="num">{{ r.n }}</b></button>
                    }
                  </div>
                }
                </div>
                <span class="cnv-reagir-ancora">
                  <button type="button" class="cnv-reagir" aria-label="Reagir à mensagem" [attr.aria-expanded]="reagindo() === item.m.id" (click)="reagindo.set(reagindo() === item.m.id ? null : item.m.id)">🙂</button>
                  @if (reagindo() === item.m.id) {
                    <span class="cnv-fora" (click)="reagindo.set(null)" aria-hidden="true"></span>
                    <span class="cnv-rapidas pop-entrar" role="menu">
                      @for (e of rapidas; track e) { <button type="button" role="menuitem" (click)="reagir(item.m.id, e)">{{ e }}</button> }
                    </span>
                  }
                </span>
              </div>
            }
          }
        }
      </div>

      <form class="cnv-escrever" (submit)="$event.preventDefault(); enviar()">
        @if (mencao() && sugestoes().length) {
          <ul class="cnv-sugestoes pop-entrar" role="listbox" aria-label="Mencionar alguém da conversa">
            @for (p of sugestoes(); track p.id; let i = $index) {
              <li role="option" [class.cnv-sugestao-ativa]="i === ativa()" [attr.aria-selected]="i === ativa()" (mousedown)="$event.preventDefault(); mencionar(p)" (mouseenter)="ativa.set(i)">
                <span class="cnv-avatar" aria-hidden="true">{{ iniciais(p.nome) }}</span>
                <span class="cnv-sugestao-nome">{{ p.nome }}</span>
                <span class="cnv-papel">{{ p.papel }}</span>
              </li>
            }
          </ul>
        }
        @if (emojisAberto()) {
          <span class="cnv-fora" (click)="emojisAberto.set(false)" aria-hidden="true"></span>
          <div class="cnv-emojis pop-entrar" role="dialog" aria-label="Emojis">
            @for (g of grupos; track g.nome) {
              <span class="cnv-emojis-grupo">{{ g.nome }}</span>
              <div>
                @for (e of g.lista; track e) { <button type="button" (click)="inserir(e)">{{ e }}</button> }
              </div>
            }
          </div>
        }
        <button type="button" class="cnv-ferramenta" aria-label="Inserir emoji" data-dica="Emojis" [attr.aria-expanded]="emojisAberto()" (click)="emojisAberto.set(!emojisAberto())">🙂</button>
        <button type="button" class="cnv-ferramenta cnv-arroba" aria-label="Mencionar alguém" data-dica="Mencionar" (click)="inserir('@')">&#64;</button>
        <textarea #campo rows="1" maxlength="2000" placeholder="Escreva uma mensagem… use @ para mencionar" aria-label="Mensagem"
          [value]="texto()" (input)="digitar($event)" (keydown)="tecla($event)" (keydown.enter)="enter($any($event))"></textarea>
        <button type="submit" class="cnv-enviar" [class.cnv-pronto]="!!texto().trim()" aria-label="Enviar mensagem" [disabled]="!texto().trim() || enviando()">
          <of-icone nome="enviar" />
        </button>
      </form>
      <small class="cnv-dica">Enter envia · Shift + Enter quebra a linha</small>
    </div>
  `,
  styles: `
    :host { display: flex; flex: 1; min-height: 0; }
    .cnv { flex: 1; min-height: 0; display: flex; flex-direction: column; }
    .cnv-pessoas { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 0 0 12px; }
    .cnv-pessoas-rotulo { margin-right: 4px; font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-pessoa { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 3px; border: 1px solid var(--borda); border-radius: 999px; background: var(--superficie-solida); font-size: 14px; }
    .cnv-dono { border-color: color-mix(in srgb, var(--acao) 40%, var(--borda)); }
    .cnv-dono .cnv-papel { color: var(--acao); }
    .cnv-pessoa-nome { font-weight: 500; }
    .cnv-papel { font-size: 12px; font-weight: 700; color: var(--tinta-2); }
    .cnv-avatar { width: 22px; height: 22px; flex: none; display: grid; place-items: center; border-radius: 30%; background: var(--ciano-fundo); color: var(--acao); font-size: 10.5px; font-weight: 700; }
    .cnv-avatar-msg { width: 24px; height: 24px; align-self: flex-start; }
    .cnv-avatar-espaco { width: 24px; flex: none; }
    .cnv-lista { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 3px; margin: 0 -16px; padding: 12px 20px; border-top: 1px solid var(--borda); border-bottom: 1px solid var(--borda); background: color-mix(in srgb, var(--neutro-fundo) 60%, var(--superficie-solida)) url('/papel-conversa-claro.svg') 0 0 / 600px; scrollbar-width: thin; }
    :host-context(.dark) .cnv-lista { background-image: url('/papel-conversa-escuro.svg'); }
    .cnv-dia { display: flex; align-items: center; gap: 12px; margin: 12px 0 8px; font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-dia::before { content: ''; flex: 1; height: 1px; background: linear-gradient(to right, transparent, var(--borda-forte)); }
    .cnv-dia::after { content: ''; flex: 1; height: 1px; background: linear-gradient(to left, transparent, var(--borda-forte)); }
    .cnv-msg { display: flex; align-items: flex-start; gap: 7px; max-width: min(72%, 540px); margin-top: 2px; animation: cnv-chegar var(--dur-pop) var(--curva) var(--atraso) backwards; }
    .cnv-novo { margin-top: 8px; }
    .cnv-minha { align-self: flex-end; flex-direction: row-reverse; }
    .cnv-balao { min-width: 0; padding: 6px 11px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-elevada); box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
    .cnv-balao.cnv-primeira { border-top-left-radius: 3px; }
    .cnv-minha .cnv-balao { border-color: color-mix(in srgb, var(--acao) 30%, transparent); background: color-mix(in srgb, var(--acao) 18%, var(--superficie-elevada)); }
    .cnv-minha .cnv-balao.cnv-primeira { border-top-left-radius: 10px; border-top-right-radius: 3px; }
    .cnv-autor { display: block; font-size: 13px; font-weight: 650; color: var(--tinta-2); }
    .cnv-texto { margin: 0; font-size: 14.5px; line-height: 1.42; white-space: pre-wrap; overflow-wrap: anywhere; }
    .cnv-hora { float: right; display: inline-flex; align-items: center; gap: 3px; margin: 5px 0 0 12px; font-variant-numeric: tabular-nums; font-size: 11.5px; line-height: 1; color: var(--tinta-2); }
    .cnv-check { font-size: 13.5px; color: var(--acao); }
    .cnv-coluna { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
    .cnv-minha .cnv-coluna { align-items: flex-end; }
    .cnv-citou { border-color: var(--acao); box-shadow: 0 0 0 2px var(--ciano-fundo); }
    .cnv-mencao { padding: 0 3px; border-radius: 4px; background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .cnv-reacoes { display: flex; flex-wrap: wrap; gap: 4px; }
    .cnv-reacao { display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 8px; border: 1px solid var(--borda); border-radius: 999px; background: var(--superficie-elevada); color: var(--tinta); font: inherit; font-size: 13.5px; cursor: pointer; animation: cnv-reagiu var(--dur-pop) var(--curva) var(--atraso) backwards; transition: border-color var(--dur-micro) var(--curva), background var(--dur-micro) var(--curva); }
    .cnv-reacao b { font-size: 12.5px; font-weight: 600; color: var(--tinta-2); }
    .cnv-reacao:hover { border-color: var(--acao); }
    .cnv-reacao-minha { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda)); background: var(--ciano-fundo); }
    .cnv-reacao-minha b { color: var(--acao); }
    .cnv-fora { position: fixed; inset: 0; z-index: 40; }
    .cnv-reagir-ancora { position: relative; flex: none; align-self: center; }
    .cnv-reagir { width: 28px; height: 28px; display: grid; place-items: center; border: 1px solid var(--borda); border-radius: 50%; background: var(--superficie-elevada); font-size: 14px; line-height: 1; cursor: pointer; opacity: 0; filter: grayscale(1); transition: opacity var(--dur-micro) var(--curva), filter var(--dur-micro) var(--curva), border-color var(--dur-micro) var(--curva); }
    .cnv-msg:hover .cnv-reagir, .cnv-reagir:focus-visible, .cnv-reagir[aria-expanded="true"] { opacity: 1; }
    .cnv-reagir:hover, .cnv-reagir[aria-expanded="true"] { filter: none; border-color: var(--acao); }
    .cnv-rapidas { position: absolute; z-index: 41; bottom: calc(100% + 6px); left: 50%; translate: -50% 0; display: flex; gap: 2px; padding: 4px 6px; border: 1px solid var(--borda-forte); border-radius: 999px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); transform-origin: bottom center; }
    .cnv-minha .cnv-rapidas { left: auto; right: -6px; translate: none; transform-origin: bottom right; }
    .cnv-rapidas button, .cnv-emojis button { width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; font-size: 19px; line-height: 1; cursor: pointer; transition: background .12s var(--curva), scale .12s var(--curva); }
    .cnv-rapidas button:hover, .cnv-emojis button:hover { background: var(--hover); scale: 1.18; }
    .cnv-carregando { margin: auto; color: var(--tinta-2); }
    .cnv-ola { margin: auto; max-width: 320px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 22px 26px; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); text-align: center; color: var(--tinta-2); font-size: 14.5px; animation: cnv-chegar var(--dur-transicao) var(--curva) var(--atraso) backwards; }
    .cnv-ola strong { color: var(--tinta); font-weight: 600; }
    .cnv-ola-icone { width: 46px; height: 46px; display: grid; place-items: center; margin-bottom: 4px; border-radius: 13px; background: var(--ciano-fundo); color: var(--acao); font-size: 21px; }
    .cnv-escrever { position: relative; display: flex; align-items: flex-end; gap: 2px; margin-top: 12px; padding: 4px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-solida); transition: border-color .2s var(--curva), box-shadow .2s var(--curva); }
    .cnv-escrever:focus-within { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda-forte)); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .cnv-escrever textarea { flex: 1; min-width: 120px; min-height: 40px; max-height: 140px; padding: 10px 10px; border: 0; background: transparent; color: var(--tinta); font: inherit; font-size: 15px; line-height: 1.35; resize: none; outline: none; field-sizing: content; }
    .cnv-ferramenta { width: 36px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: 10px; background: transparent; color: var(--tinta-2); font-size: 17px; line-height: 1; cursor: pointer; filter: grayscale(1); transition: background .15s var(--curva), filter .15s var(--curva), color .15s var(--curva); }
    .cnv-ferramenta:hover, .cnv-ferramenta[aria-expanded="true"] { background: var(--hover); color: var(--acao); filter: none; }
    .cnv-arroba { font-size: 18px; font-weight: 600; filter: none; }
    .cnv-emojis { position: absolute; z-index: 41; left: 0; bottom: calc(100% + 8px); width: min(340px, 100%); max-height: 300px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; padding: 10px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); scrollbar-width: thin; transform-origin: bottom left; }
    .cnv-emojis div { display: grid; grid-template-columns: repeat(auto-fill, 34px); gap: 2px; }
    .cnv-emojis-grupo { margin: 6px 2px 2px; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-emojis-grupo:first-child { margin-top: 0; }
    .cnv-sugestoes { position: absolute; z-index: 41; left: 0; bottom: calc(100% + 8px); width: min(340px, 100%); margin: 0; padding: 4px; list-style: none; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); transform-origin: bottom left; }
    .cnv-sugestoes li { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 8px; cursor: pointer; }
    .cnv-sugestao-ativa { background: var(--hover); }
    .cnv-sugestao-nome { flex: 1; min-width: 0; font-size: 14.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cnv-enviar { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: 12px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background .18s ease, color .18s ease, opacity .18s ease; }
    .cnv-enviar.cnv-pronto { background: var(--primario); color: var(--primario-texto); }
    .cnv-enviar.cnv-pronto:hover:not(:disabled) { background: var(--primario-hover); }
    .cnv-enviar:disabled:not(.cnv-pronto) { cursor: default; }
    .cnv-dica { padding-top: 6px; font-size: 12.5px; color: var(--tinta-2); }
    @keyframes cnv-reagiu { from { opacity: 0; scale: .6; } }
    @keyframes cnv-chegar { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .cnv-msg, .cnv-ola, .cnv-reacao { animation: none; } }
  `,
})
export class ConversaSolicitacao implements OnInit {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  readonly idSolicitacao = input.required<number>();
  readonly visivel = input(false);
  readonly naoLidasIniciais = input(0);
  readonly naoLidas = output<number>();

  protected readonly iniciais = iniciais;
  protected readonly participantes = signal<Participante[]>([]);
  protected readonly mensagens = signal<Mensagem[]>([]);
  protected readonly carregado = signal(false);
  protected readonly texto = signal('');
  protected readonly enviando = signal(false);
  private readonly pendentes = signal(0);
  private readonly auth = inject(AuthService);
  protected readonly eu = computed(() => this.auth.usuario()?.id ?? 0);
  protected readonly rapidas = RAPIDAS;
  protected readonly grupos = EMOJIS;
  protected readonly reagindo = signal<number | null>(null);
  protected readonly emojisAberto = signal(false);
  protected readonly mencao = signal<{ inicio: number; termo: string } | null>(null);
  protected readonly ativa = signal(0);
  private readonly reacoes = signal<Reacao[]>([]);
  protected readonly reacoesDe = computed(() => {
    const porMensagem = new Map<number, ReacaoResumo[]>();
    for (const r of this.reacoes()) {
      const lista = porMensagem.get(r.idMensagem) ?? [];
      const atual = lista.find(x => x.emoji === r.emoji);
      const nome = r.idUsuario === this.eu() ? 'Você' : r.usuario;
      if (atual) {
        atual.n++;
        atual.minha ||= r.idUsuario === this.eu();
        atual.nomes += `, ${nome}`;
      } else {
        lista.push({ emoji: r.emoji, n: 1, minha: r.idUsuario === this.eu(), nomes: nome });
      }
      porMensagem.set(r.idMensagem, lista);
    }
    return porMensagem;
  });
  protected readonly sugestoes = computed(() => {
    const termo = (this.mencao()?.termo ?? '').toLocaleLowerCase('pt-BR');
    return this.participantes().filter(p => p.id !== this.eu() && p.nome.toLocaleLowerCase('pt-BR').includes(termo)).slice(0, 6);
  });
  private readonly padraoMencao = computed(() => {
    const nomes = this.participantes().map(p => p.nome).sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return nomes.length ? new RegExp(`(@(?:${nomes.join('|')}))`) : null;
  });
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');
  private readonly campo = viewChild<ElementRef<HTMLTextAreaElement>>('campo');
  private relogio?: ReturnType<typeof setInterval>;

  protected readonly itens = computed<Item[]>(() => {
    const hoje = new Date().toLocaleDateString('sv-SE');
    const ontem = new Date(Date.now() - 86400000).toLocaleDateString('sv-SE');
    const itens: Item[] = [];
    let anterior: Mensagem | null = null;
    for (const m of this.mensagens()) {
      const dia = diaDe(m.dataCriacao);
      if (!anterior || diaDe(anterior.dataCriacao) !== dia) {
        const data = new Date(m.dataCriacao);
        const curta = data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '').replace(' de ', ' ');
        const semana = data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
        itens.push({ tipo: 'dia', rotulo: `${dia === hoje ? 'Hoje' : dia === ontem ? 'Ontem' : semana} · ${curta}` });
        anterior = null;
      }
      const novoAutor = !anterior || anterior.idUsuario !== m.idUsuario || new Date(m.dataCriacao).getTime() - new Date(anterior.dataCriacao).getTime() > 5 * 60000;
      itens.push({ tipo: 'msg', m, novoAutor });
      anterior = m;
    }
    return itens;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.relogio));
    effect(() => {
      if (this.visivel()) untracked(() => this.lendo(true));
    });
    effect(() => {
      this.idSolicitacao();
      untracked(() => this.reiniciar());
    });
    effect(aoLimpar => {
      const el = this.lista()?.nativeElement;
      if (!el) return;
      const aoRolar = () => {
        if (this.pendentes() > 0) this.lendo();
      };
      el.addEventListener('scroll', aoRolar, { passive: true });
      aoLimpar(() => el.removeEventListener('scroll', aoRolar));
    });
    afterNextRender(() => this.rolarParaFim(false));
  }

  ngOnInit(): void {
    this.relogio = setInterval(() => this.buscar(false), INTERVALO);
  }

  private reiniciar(): void {
    this.mensagens.set([]);
    this.participantes.set([]);
    this.carregado.set(false);
    this.pendentes.set(this.naoLidasIniciais());
    this.buscar(true);
  }

  protected primeiroNome(nome: string): string {
    return nome.trim().split(/\s+/)[0];
  }

  protected partes(texto: string): { t: string; m: boolean }[] {
    const padrao = this.padraoMencao();
    if (!padrao) return [{ t: texto, m: false }];
    return texto.split(padrao).map((t, i) => ({ t, m: i % 2 === 1 })).filter(p => p.t);
  }

  protected async reagir(idMensagem: number, emoji: string): Promise<void> {
    this.reagindo.set(null);
    try {
      await this.servico.reagir(this.idSolicitacao(), idMensagem, emoji);
      await this.buscar(false);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected inserir(trecho: string): void {
    const campo = this.campo()?.nativeElement;
    if (!campo) return;
    const inicio = campo.selectionStart ?? campo.value.length;
    const fim = campo.selectionEnd ?? inicio;
    this.escrever(campo, campo.value.slice(0, inicio) + trecho + campo.value.slice(fim), inicio + trecho.length);
  }

  protected mencionar(p: Participante): void {
    const campo = this.campo()?.nativeElement;
    const m = this.mencao();
    if (!campo || !m) return;
    const fim = campo.selectionStart ?? campo.value.length;
    const trecho = `@${p.nome} `;
    this.escrever(campo, campo.value.slice(0, m.inicio) + trecho + campo.value.slice(fim), m.inicio + trecho.length);
  }

  private escrever(campo: HTMLTextAreaElement, valor: string, cursor: number): void {
    campo.value = valor;
    campo.setSelectionRange(cursor, cursor);
    campo.focus();
    campo.dispatchEvent(new Event('input'));
  }

  protected tecla(evento: KeyboardEvent): void {
    const n = this.sugestoes().length;
    if (!this.mencao() || !n) return;
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault();
      this.ativa.update(i => (i + (evento.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (evento.key === 'Tab') {
      evento.preventDefault();
      this.mencionar(this.sugestoes()[this.ativa()]);
    } else if (evento.key === 'Escape') {
      evento.preventDefault();
      evento.stopPropagation();
      this.mencao.set(null);
    }
  }

  protected digitar(evento: Event): void {
    const campo = evento.target as HTMLTextAreaElement;
    this.texto.set(campo.value);
    const antes = campo.value.slice(0, campo.selectionStart ?? campo.value.length);
    const achado = /(?:^|\s)@([\p{L} ]{0,30})$/u.exec(antes);
    this.mencao.set(achado ? { inicio: antes.length - achado[1].length - 1, termo: achado[1] } : null);
    this.ativa.set(0);
    campo.style.height = 'auto';
    campo.style.height = `${Math.min(campo.scrollHeight + 2, 140)}px`;
  }

  protected enter(evento: KeyboardEvent): void {
    if (evento.shiftKey || evento.isComposing) return;
    evento.preventDefault();
    if (this.mencao() && this.sugestoes().length) {
      this.mencionar(this.sugestoes()[this.ativa()]);
      return;
    }
    this.enviar();
  }

  protected async enviar(): Promise<void> {
    const texto = this.texto().trim();
    if (!texto || this.enviando()) return;
    this.enviando.set(true);
    try {
      const mencionados = this.participantes().filter(p => texto.includes(`@${p.nome}`)).map(p => p.id);
      await this.servico.enviarMensagem(this.idSolicitacao(), texto, mencionados);
      this.texto.set('');
      this.mencao.set(null);
      this.emojisAberto.set(false);
      const campo = this.campo()?.nativeElement;
      if (campo) {
        campo.value = '';
        campo.style.height = '';
        campo.focus();
      }
      await this.buscar(false);
      this.rolarParaFim(true);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  protected lendo(forcar = false): void {
    if (!this.visivel() && !forcar) return;
    const ultima = this.mensagens().at(-1);
    if (this.pendentes() > 0 && ultima) {
      this.pendentes.set(0);
      this.naoLidas.emit(0);
      this.servico.marcarLidas(this.idSolicitacao(), ultima.id).catch(() => {});
    }
  }

  private async buscar(inicial: boolean): Promise<void> {
    try {
      const ultima = this.mensagens().at(-1)?.id ?? 0;
      const conversa = await this.servico.conversa(this.idSolicitacao(), inicial ? 0 : ultima);
      this.participantes.set(conversa.participantes);
      this.reacoes.set(conversa.reacoes ?? []);
      if (inicial) {
        this.mensagens.set(conversa.mensagens);
      } else if (conversa.mensagens.length) {
        const perto = this.pertoDoFim();
        this.mensagens.update(atual => [...atual, ...conversa.mensagens.filter(m => m.id > ultima)]);
        const deOutros = conversa.mensagens.filter(m => !m.minha).length;
        if (deOutros) {
          this.pendentes.update(n => n + deOutros);
          this.naoLidas.emit(this.pendentes());
        }
        if (perto) this.rolarParaFim(true);
      }
      this.carregado.set(true);
      if (inicial) this.rolarParaFim(false);
      if (this.visivel()) this.lendo();
    } catch (erro) {
      if (inicial) {
        this.carregado.set(true);
        this.avisos.erro(erro);
      }
    }
  }

  private pertoDoFim(): boolean {
    const el = this.lista()?.nativeElement;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  private rolarParaFim(suave: boolean): void {
    requestAnimationFrame(() => {
      const el = this.lista()?.nativeElement;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: suave ? 'smooth' : 'auto' });
    });
  }
}
