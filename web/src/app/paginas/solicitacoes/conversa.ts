import { DatePipe } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, OnInit, output, signal, untracked, viewChild } from '@angular/core';
import { AvisosService } from '../../core/avisos';
import { Mensagem, Participante } from '../../core/modelos';
import { iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { SolicitacoesService } from './solicitacoes.service';

type Item = { tipo: 'dia'; rotulo: string } | { tipo: 'msg'; m: Mensagem; novoAutor: boolean };

const INTERVALO = 8000;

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

      <div #lista class="cnv-lista" aria-live="polite" (scroll)="lendo()">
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
                <div class="cnv-balao" [class.cnv-primeira]="item.novoAutor">
                  @if (item.novoAutor && !item.m.minha) { <span class="cnv-autor">{{ item.m.autor }}</span> }
                  <p class="cnv-texto">{{ item.m.texto }}<time class="cnv-hora num" [attr.data-dica]="(item.m.dataCriacao | date: 'EEEE, dd/MM/yyyy') + '\nàs ' + (item.m.dataCriacao | date: 'HH:mm')">{{ item.m.dataCriacao | date: 'HH:mm' }}@if (item.m.minha) { <of-icone class="cnv-check" nome="check" /> }</time></p>
                </div>
              </div>
            }
          }
        }
      </div>

      <form class="cnv-escrever" (submit)="$event.preventDefault(); enviar()">
        <textarea #campo rows="1" maxlength="2000" placeholder="Escreva uma mensagem…" aria-label="Mensagem"
          [value]="texto()" (input)="digitar($event)" (keydown.enter)="enter($any($event))"></textarea>
        <button type="submit" class="cnv-enviar" [class.cnv-pronto]="!!texto().trim()" aria-label="Enviar mensagem" title="Enviar (Enter)" [disabled]="!texto().trim() || enviando()">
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
    .cnv-pessoas-rotulo { margin-right: 4px; font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-pessoa { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 3px; border: 1px solid var(--borda); border-radius: 999px; background: var(--superficie-solida); font-size: 12.5px; }
    .cnv-dono { border-color: color-mix(in srgb, var(--acao) 40%, var(--borda)); }
    .cnv-dono .cnv-papel { color: var(--acao); }
    .cnv-pessoa-nome { font-weight: 500; }
    .cnv-papel { font-size: 10.5px; font-weight: 700; color: var(--tinta-2); }
    .cnv-avatar { width: 22px; height: 22px; flex: none; display: grid; place-items: center; border-radius: 30%; background: var(--ciano-fundo); color: var(--acao); font-size: 9px; font-weight: 700; }
    .cnv-avatar-msg { width: 24px; height: 24px; align-self: flex-start; }
    .cnv-avatar-espaco { width: 24px; flex: none; }
    .cnv-lista { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; margin: 0 -16px; padding: 12px 20px; border-top: 1px solid var(--borda); border-bottom: 1px solid var(--borda); background: color-mix(in srgb, var(--neutro-fundo) 60%, var(--superficie-solida)); scroll-behavior: smooth; scrollbar-width: thin; }
    .cnv-dia { display: flex; align-items: center; gap: 12px; margin: 12px 0 8px; font-family: var(--fonte-mono); font-size: 10.5px; letter-spacing: .12em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-dia::before { content: ''; flex: 1; height: 1px; background: linear-gradient(to right, transparent, var(--borda-forte)); }
    .cnv-dia::after { content: ''; flex: 1; height: 1px; background: linear-gradient(to left, transparent, var(--borda-forte)); }
    .cnv-msg { display: flex; align-items: flex-start; gap: 7px; max-width: min(72%, 540px); margin-top: 2px; animation: cnv-chegar .18s ease-out; }
    .cnv-novo { margin-top: 8px; }
    .cnv-minha { align-self: flex-end; flex-direction: row-reverse; }
    .cnv-balao { min-width: 0; padding: 5px 10px; border: 1px solid var(--borda); border-radius: 10px; background: var(--superficie-solida); box-shadow: 0 1px 1px rgba(0, 0, 0, .04); }
    .cnv-balao.cnv-primeira { border-top-left-radius: 3px; }
    .cnv-minha .cnv-balao { border-color: color-mix(in srgb, var(--acao) 26%, transparent); background: color-mix(in srgb, var(--acao) 11%, var(--superficie-solida)); box-shadow: none; }
    .cnv-minha .cnv-balao.cnv-primeira { border-top-left-radius: 10px; border-top-right-radius: 3px; }
    .cnv-autor { display: block; font-size: 11.5px; font-weight: 650; color: var(--tinta-2); }
    .cnv-texto { margin: 0; font-size: 13px; line-height: 1.42; white-space: pre-wrap; overflow-wrap: anywhere; }
    .cnv-hora { float: right; display: inline-flex; align-items: center; gap: 3px; margin: 5px 0 0 12px; font-family: var(--fonte-mono); font-size: 10px; line-height: 1; color: var(--tinta-2); }
    .cnv-check { font-size: 12px; color: var(--acao); }
    .cnv-carregando { margin: auto; color: var(--tinta-2); }
    .cnv-ola { margin: auto; max-width: 320px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 22px 26px; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); text-align: center; color: var(--tinta-2); font-size: 13px; animation: cnv-chegar .35s var(--curva); }
    .cnv-ola strong { color: var(--tinta); font-weight: 600; }
    .cnv-ola-icone { width: 46px; height: 46px; display: grid; place-items: center; margin-bottom: 4px; border-radius: 13px; background: var(--ciano-fundo); color: var(--acao); font-size: 21px; }
    .cnv-escrever { display: flex; align-items: flex-end; gap: 6px; margin-top: 12px; padding: 4px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-solida); transition: border-color .2s var(--curva), box-shadow .2s var(--curva); }
    .cnv-escrever:focus-within { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda-forte)); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .cnv-escrever textarea { flex: 1; min-width: 120px; min-height: 40px; max-height: 140px; padding: 10px 10px; border: 0; background: transparent; color: var(--tinta); font: inherit; font-size: 13.5px; line-height: 1.35; resize: none; outline: none; field-sizing: content; }
    .cnv-enviar { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: 12px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background .18s ease, color .18s ease, opacity .18s ease; }
    .cnv-enviar.cnv-pronto { background: var(--primario); color: var(--primario-texto); }
    .cnv-enviar.cnv-pronto:hover:not(:disabled) { background: var(--primario-hover); }
    .cnv-enviar:disabled:not(.cnv-pronto) { cursor: default; }
    .cnv-dica { padding-top: 6px; font-size: 11px; color: var(--tinta-2); }
    @keyframes cnv-chegar { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .cnv-msg, .cnv-ola { animation: none; } .cnv-lista { scroll-behavior: auto; } }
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

  protected digitar(evento: Event): void {
    const campo = evento.target as HTMLTextAreaElement;
    this.texto.set(campo.value);
    campo.style.height = 'auto';
    campo.style.height = `${Math.min(campo.scrollHeight + 2, 140)}px`;
  }

  protected enter(evento: KeyboardEvent): void {
    if (evento.shiftKey || evento.isComposing) return;
    evento.preventDefault();
    this.enviar();
  }

  protected async enviar(): Promise<void> {
    const texto = this.texto().trim();
    if (!texto || this.enviando()) return;
    this.enviando.set(true);
    try {
      await this.servico.enviarMensagem(this.idSolicitacao(), texto);
      this.texto.set('');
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
