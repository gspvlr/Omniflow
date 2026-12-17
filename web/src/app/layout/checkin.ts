import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { AuthService } from '../core/auth';
import { AvisosService } from '../core/avisos';
import { Conquista, InsigniasService, MedalhaPerfil, previa } from '../core/insignias';
import { Icone } from '../shared/icone';
import { Medalha } from '../shared/medalha';

const SERIE: [string, number][] = [['checkin-semana', 5], ['checkin-mes', 20], ['checkin-cem', 100], ['checkin-ano', 220]];
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const chaveDia = (d: Date) => d.toLocaleDateString('sv-SE');
const somar = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

@Component({
  selector: 'of-checkin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, Medalha],
  host: { class: 'cki-ancora', '(document:keydown.escape)': 'fechar()' },
  template: `
    @if (servico.checkin(); as s) {
      <button type="button" class="cki-bt" [class.cki-aceso]="s.feitoHoje" [class.cki-pendente]="!s.feitoHoje && s.disponivel" aria-haspopup="dialog"
        [attr.aria-label]="'Check-in: ' + s.sequencia + (s.sequencia === 1 ? ' dia' : ' dias') + ' de sequência'"
        (click)="alternar()" (pointerenter)="entrar($event)" (pointerleave)="sair($event)">
        <of-icone nome="fogo" /><b class="num">{{ s.sequencia }}</b>
      </button>
      @if (aberto() || hover()) {
        @if (aberto()) { <span class="cki-fundo" (click)="fechar()" aria-hidden="true"></span> }
        <div class="cki" role="dialog" aria-label="Check-in diário" (pointerenter)="entrar($event)" (pointerleave)="sair($event)">
          <div class="cki-topo">
            <span class="cki-fogo" [class.cki-aceso]="s.feitoHoje"><of-icone nome="fogo" /></span>
            <span class="cki-n"><strong class="num">{{ s.sequencia }}</strong><small>{{ s.sequencia === 1 ? 'dia de sequência' : 'dias de sequência' }}</small></span>
            <button type="button" class="cki-x" aria-label="Fechar" (click)="fechar()"><of-icone nome="x" /></button>
          </div>
          <p class="cki-msg">
            @if (s.feitoHoje) { Feito hoje. Volte amanhã. }
            @else if (s.disponivel && s.folga) { {{ s.folga }}: o check-in de hoje vale como bônus. }
            @else if (s.disponivel) { Falta o check-in de hoje. }
            @else { {{ s.motivo }} }
          </p>
          @if (!s.feitoHoje && s.disponivel) {
            <button type="button" class="cki-fazer" [disabled]="fazendo()" (click)="fazer()"><of-icone nome="fogo" />{{ fazendo() ? 'Registrando…' : 'Fazer check-in' }}</button>
          }
          <div class="cki-mes">
            @switch (vista()) {
              @case ('dias') {
                <div class="cki-mes-cab">
                  <button type="button" aria-label="Mês anterior" (click)="mover(-1)"><of-icone nome="esquerda" /></button>
                  <span class="cki-titulo">
                    <button type="button" class="cki-tit" (click)="vista.set('meses')">{{ nomeMes(mes().getMonth()) }}</button>
                    <button type="button" class="cki-tit" (click)="vista.set('anos')">{{ mes().getFullYear() }}</button>
                  </span>
                  <button type="button" aria-label="Próximo mês" [disabled]="mes() >= mesAtual" (click)="mover(1)"><of-icone nome="direita" /></button>
                </div>
                <div class="cki-grade" (pointerleave)="foco.set(null)">
                  @for (d of semana; track $index) { <span class="cki-sem">{{ d }}</span> }
                  @for (v of vazios(); track $index) { <span></span> }
                  @for (d of dias(); track d.chave) {
                    <button type="button" class="cki-dia" [class.cki-feito]="d.feito" [class.cki-bonus]="d.bonus" [class.cki-feriado]="d.feriado && !d.feito" [class.cki-ponte]="d.ponte"
                      [class.cki-liga-esq]="d.antes" [class.cki-liga-dir]="d.depois" [class.cki-escudo]="d.escudo" [class.cki-hoje]="d.hoje" [class.cki-futuro]="d.futuro"
                      [class.cki-fds]="d.fds" [class.cki-fixado]="fixado() === d.chave" [attr.aria-label]="detalhe(d.data)"
                      (pointerenter)="focarDia($event, d.data)" (focus)="foco.set(d.data)" (click)="clicarDia(d.chave)"><i>{{ d.data.getDate() }}</i></button>
                  }
                </div>
                <p class="cki-info" aria-live="polite">{{ dicaLegenda() ?? detalhe(foco() ?? (fixado() ? dataDe(fixado()!) : hoje)) }}</p>
                <div class="cki-legenda">
                  <button type="button" (click)="dicaLegenda.set('Check-in registrado no dia.')"><i class="cki-l cki-l-feito"></i>check-in</button>
                  <button type="button" data-dica="Uma falta por semana não zera a sequência" (click)="dicaLegenda.set('Escudo: uma falta por semana não zera a sequência.')"><i class="cki-l cki-l-escudo"></i>escudo</button>
                  <button type="button" data-dica="Check-in em fim de semana ou feriado: conta, mas não é obrigatório" (click)="dicaLegenda.set('Bônus: check-in em fim de semana ou feriado conta sem ser obrigatório.')"><i class="cki-l cki-l-bonus"></i>bônus</button>
                  <button type="button" data-dica="Feriado nacional: não precisa de check-in" (click)="dicaLegenda.set('Feriado nacional: não precisa de check-in.')"><i class="cki-l cki-l-feriado"></i>feriado</button>
                </div>
              }
              @case ('meses') {
                <div class="cki-mes-cab">
                  <button type="button" aria-label="Ano anterior" (click)="ano.set(ano() - 1)"><of-icone nome="esquerda" /></button>
                  <button type="button" class="cki-tit" (click)="vista.set('anos')">{{ ano() }}</button>
                  <button type="button" aria-label="Próximo ano" [disabled]="ano() >= hoje.getFullYear()" (click)="ano.set(ano() + 1)"><of-icone nome="direita" /></button>
                </div>
                <div class="cki-escolha">
                  @for (m of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]; track m) {
                    @let inicio = inicioMes(ano(), m);
                    @let qtd = contar(ano(), m);
                    <button type="button" [class.cki-atual]="inicio.getTime() === mes().getTime()" [disabled]="inicio > mesAtual" (click)="mes.set(inicio); vista.set('dias')">
                      <b>{{ nomeMes(m).slice(0, 3) }}</b><small class="num">{{ qtd > 0 ? (qtd === 1 ? '1 dia' : qtd + ' dias') : '–' }}</small>
                    </button>
                  }
                </div>
              }
              @default {
                <div class="cki-mes-cab"><span></span><b>Escolha o ano</b><span></span></div>
                <div class="cki-escolha">
                  @for (a of anos(); track a) {
                    @let qtd = contar(a, null);
                    <button type="button" [class.cki-atual]="a === mes().getFullYear()" (click)="ano.set(a); vista.set('meses')">
                      <b>{{ a }}</b><small class="num">{{ qtd > 0 ? (qtd === 1 ? '1 dia' : qtd + ' dias') : '–' }}</small>
                    </button>
                  }
                </div>
              }
            }
          </div>
          <div class="cki-serie">
            @for (m of serie(); track m.chave) {
              <button type="button" class="cki-marco" [class.cki-ganho]="m.ganhou" [attr.data-dica]="m.nome + ' · ver a insígnia'" (click)="fechar(); previa.emit(m.medalha)">
                <span class="cki-md"><of-medalha [m]="m.medalha" [tamanho]="52" /></span>
                <small>{{ m.dias }} dias</small>
                <span class="cki-barra"><i [style.width.%]="m.pct"></i></span>
              </button>
            }
          </div>
        </div>
      }
    }
  `,
  styles: `
    :host { position: relative; display: inline-flex; }
    .cki-bt { position: relative; display: inline-flex; align-items: center; gap: 2px; height: 30px; padding: 0 9px 0 6px; border: 0; border-radius: 999px; background: transparent; color: var(--tinta-2); font-size: 18px; cursor: pointer; transition: background var(--t-2) var(--curva), transform var(--t-2) var(--curva); }
    .cki-bt:hover { background: var(--ciano-fundo); transform: translateY(-1px); }
    .cki-bt b { font-size: 14px; font-weight: 800; }
    .cki-bt.cki-aceso, .cki-bt.cki-pendente { color: var(--acao); }
    .cki-bt.cki-pendente::after { content: ''; position: absolute; top: 5px; right: 5px; width: 8px; height: 8px; border-radius: 50%; background: var(--primario); box-shadow: 0 0 0 2px var(--superficie-solida); animation: cki-pulso 1.8s ease-in-out infinite; }
    @keyframes cki-pulso { 50% { transform: scale(1.35); opacity: .6; } }
    .cki-fundo { position: fixed; inset: 0; z-index: 1400; background: rgba(8, 8, 10, .12); }
    .cki { position: absolute; top: calc(100% + 10px); right: -8px; z-index: 1401; width: 360px; max-width: calc(100vw / var(--zoom, 1) - 24px); max-height: calc(var(--vvh, 100dvh) - 80px); overflow: auto; display: flex; flex-direction: column; gap: 14px; padding: 18px; border: 1px solid var(--borda-forte); border-radius: 18px; background: var(--superficie-solida); color: var(--tinta); box-shadow: var(--sombra-elevada); animation: cki-in .35s cubic-bezier(.16, 1, .3, 1) both; }
    @keyframes cki-in { from { opacity: 0; transform: translateY(-10px) scale(.98); } }
    .cki-topo { display: flex; align-items: center; gap: 12px; }
    .cki-fogo { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 16px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 34px; }
    .cki-fogo.cki-aceso { background: linear-gradient(160deg, #8DB8C2, var(--primario)); color: #fff; box-shadow: 0 10px 24px -10px color-mix(in srgb, var(--primario) 80%, transparent); animation: cki-chama 2.4s ease-in-out infinite; }
    @keyframes cki-chama { 50% { transform: translateY(-2px) scale(1.04); } }
    .cki-n { display: flex; flex-direction: column; flex: 1; line-height: 1.1; }
    .cki-n strong { font-size: 30px; font-weight: 800; color: var(--acao); }
    .cki-n small { color: var(--tinta-2); font-size: 13px; }
    .cki-x { display: grid; place-items: center; align-self: flex-start; width: 30px; height: 30px; border: 0; border-radius: 8px; background: none; color: var(--tinta-2); font-size: 16px; cursor: pointer; }
    .cki-msg { margin: 0; color: var(--tinta-2); font-size: 13px; text-align: center; }
    .cki-fazer { display: flex; align-items: center; justify-content: center; gap: 8px; height: 46px; border: 0; border-radius: 12px; background: var(--primario); color: var(--primario-texto); font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; box-shadow: 0 4px 0 color-mix(in srgb, var(--primario) 70%, #000); transition: transform .1s, box-shadow .1s; }
    .cki-fazer of-icone { font-size: 20px; }
    .cki-fazer:active { transform: translateY(3px); box-shadow: 0 1px 0 color-mix(in srgb, var(--primario) 70%, #000); }
    .cki-fazer:disabled { opacity: .7; cursor: default; }
    .cki-mes { padding: 12px; border: 1px solid var(--borda); border-radius: 14px; }
    .cki-mes-cab { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 13.5px; }
    .cki-mes-cab button { display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 8px; background: none; color: var(--tinta-2); font-size: 15px; cursor: pointer; }
    .cki-mes-cab button:disabled { opacity: .3; cursor: default; }
    .cki-titulo { display: inline-flex; gap: 2px; }
    .cki-mes-cab .cki-tit { width: auto; padding: 0 8px; font: inherit; font-size: 13.5px; font-weight: 700; color: var(--tinta); }
    .cki-mes-cab .cki-tit:hover { background: var(--hover); color: var(--acao); }
    .cki-grade { display: grid; grid-template-columns: repeat(7, 1fr); row-gap: 4px; }
    .cki-sem { padding-bottom: 4px; font-size: 10.5px; font-weight: 700; color: var(--tinta-2); text-align: center; }
    .cki-dia { position: relative; display: grid; place-items: center; height: 34px; padding: 0; border: 0; background: none; font: inherit; cursor: pointer; }
    .cki-dia:focus-visible { outline: none; }
    .cki-dia i { position: relative; z-index: 1; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; font-size: 12px; font-weight: 600; font-style: normal; color: var(--tinta-2); }
    .cki-dia:hover i, .cki-dia:focus-visible i { box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--tinta) 35%, transparent); }
    .cki-dia.cki-fixado i { box-shadow: 0 0 0 2px var(--superficie-solida), 0 0 0 4px var(--acao); }
    .cki-dia.cki-fds i, .cki-dia.cki-futuro i { opacity: .6; }
    .cki-dia.cki-feito i { background: var(--primario); color: var(--primario-texto); opacity: 1; }
    .cki-dia.cki-escudo i { box-shadow: inset 0 0 0 2px var(--atencao); color: var(--atencao); }
    .cki-dia.cki-hoje i { box-shadow: inset 0 0 0 2px var(--acao); }
    .cki-dia.cki-feito.cki-hoje i { box-shadow: 0 0 0 3px color-mix(in srgb, var(--primario) 35%, transparent); }
    .cki-dia.cki-liga-esq::before, .cki-dia.cki-liga-dir::after { content: ''; position: absolute; top: 4px; bottom: 4px; background: color-mix(in srgb, var(--primario) 28%, transparent); }
    .cki-dia.cki-liga-esq::before { left: 0; right: 50%; }
    .cki-dia.cki-liga-dir::after { left: 50%; right: 0; }
    .cki-dia.cki-ponte.cki-liga-esq::before, .cki-dia.cki-ponte.cki-liga-dir::after { background: color-mix(in srgb, var(--primario) 16%, transparent); }
    .cki-dia.cki-feriado i { outline: 1.5px dashed var(--tinta-2); outline-offset: -3px; }
    .cki-dia.cki-bonus i { background: linear-gradient(135deg, #8DB8C2, var(--primario)); box-shadow: 0 0 0 2px color-mix(in srgb, #8DB8C2 35%, transparent); }
    .cki-info { min-height: 32px; margin: 8px 0 0; padding: 7px 10px; border-radius: 10px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 12px; line-height: 1.4; }
    .cki-legenda { display: flex; flex-wrap: wrap; gap: 6px 10px; margin-top: 8px; color: var(--tinta-2); font-size: 11px; }
    .cki-legenda button { display: inline-flex; align-items: center; gap: 5px; padding: 2px 4px; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
    .cki-legenda button:hover { background: var(--hover); color: var(--tinta); }
    .cki-l { width: 10px; height: 10px; border-radius: 50%; }
    .cki-l-feito { background: var(--primario); }
    .cki-l-escudo { box-shadow: inset 0 0 0 2px var(--atencao); }
    .cki-l-bonus { background: linear-gradient(135deg, #8DB8C2, var(--primario)); }
    .cki-l-feriado { outline: 1.5px dashed var(--tinta-2); outline-offset: -1.5px; }
    .cki-escolha { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .cki-escolha button { display: grid; justify-items: center; gap: 2px; padding: 10px 4px; border: 1px solid var(--borda); border-radius: 10px; background: none; color: var(--tinta); font: inherit; cursor: pointer; }
    .cki-escolha button:hover:not(:disabled) { border-color: var(--acao); }
    .cki-escolha button:disabled { opacity: .35; cursor: default; }
    .cki-escolha button.cki-atual { border-color: var(--acao); background: var(--ciano-fundo); }
    .cki-escolha b { font-size: 13px; }
    .cki-escolha small { font-size: 10.5px; font-weight: 600; color: var(--tinta-2); }
    .cki-serie { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .cki-marco { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 4px; border: 0; border-radius: 12px; background: none; color: var(--tinta-2); font: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer; transition: background var(--t-2) var(--curva), transform var(--t-2) var(--curva); }
    .cki-marco:hover { background: var(--hover); transform: translateY(-2px); }
    .cki-md { display: grid; place-items: center; width: 52px; height: 52px; transition: filter .2s, opacity .2s; }
    .cki-marco:not(.cki-ganho) .cki-md { filter: grayscale(1); opacity: .55; }
    .cki-marco:hover .cki-md { filter: none; opacity: 1; }
    .cki-marco.cki-ganho small { color: var(--acao); font-weight: 700; }
    .cki-barra { display: block; width: 100%; height: 4px; overflow: hidden; border-radius: 2px; background: var(--neutro-fundo); }
    .cki-barra i { display: block; height: 100%; background: var(--primario); }
    @media (max-width: 600px) {
      .cki { position: fixed; top: calc(54px + env(safe-area-inset-top)); left: 8px; right: 8px; width: auto; max-width: none; max-height: calc(var(--vvh, 100dvh) - 66px - env(safe-area-inset-top)); padding: 14px; gap: 10px; }
      .cki-x { width: 36px; height: 36px; }
      .cki-mes-cab button { min-width: 34px; min-height: 34px; }
      .cki-serie { gap: 4px; }
      .cki-md { width: 42px; height: 42px; }
      .cki-md of-medalha { --s: 42px !important; }
    }
    @media (max-width: 360px) {
      .cki-serie { grid-template-columns: repeat(2, 1fr); }
    }
    @media (prefers-reduced-motion: reduce) { .cki, .cki-fogo.cki-aceso, .cki-bt.cki-pendente::after { animation: none; } }
  `,
})
export class CheckIn {
  protected readonly servico = inject(InsigniasService);
  private readonly avisos = inject(AvisosService);
  private readonly auth = inject(AuthService);
  readonly previa = output<MedalhaPerfil>();
  protected readonly semana = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  protected readonly hoje = new Date(new Date().setHours(0, 0, 0, 0));
  protected readonly mesAtual = new Date(this.hoje.getFullYear(), this.hoje.getMonth(), 1);
  protected readonly aberto = signal(false);
  protected readonly hover = signal(false);
  protected readonly fazendo = signal(false);
  protected readonly vista = signal<'dias' | 'meses' | 'anos'>('dias');
  protected readonly mes = signal(this.mesAtual);
  protected readonly ano = signal(this.hoje.getFullYear());
  protected readonly foco = signal<Date | null>(null);
  protected readonly fixado = signal<string | null>(null);
  protected readonly dicaLegenda = signal<string | null>(null);
  private readonly feitos = signal(new Set<string>());
  private readonly catalogo = signal<Conquista[]>([]);
  private espera = 0;
  private carregado = -1;

  private readonly feriados = computed(() => new Map((this.servico.checkin()?.feriados ?? []).map(f => [f.dia.slice(0, 10), f.nome])));
  private readonly escudos = computed(() => new Set((this.servico.checkin()?.semana ?? []).filter(s => s.situacao === 'escudo').map(s => s.dia.slice(0, 10))));

  protected readonly vazios = computed(() => Array(this.mes().getDay()).fill(0));
  protected readonly dias = computed(() => {
    const m = this.mes();
    const total = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    return Array.from({ length: total }, (_, i) => {
      const data = new Date(m.getFullYear(), m.getMonth(), i + 1);
      const chave = chaveDia(data);
      const feito = this.feitos().has(chave);
      const ponte = this.ponte(data);
      const liga = (d: Date) => this.feitos().has(chaveDia(d)) || this.ponte(d);
      return {
        data, chave, feito, ponte, bonus: feito && !this.util(data), feriado: this.feriados().has(chave), escudo: this.escudos().has(chave),
        antes: (feito || ponte) && liga(somar(data, -1)), depois: (feito || ponte) && liga(somar(data, 1)),
        hoje: data.getTime() === this.hoje.getTime(), futuro: data > this.hoje, fds: data.getDay() === 0 || data.getDay() === 6,
      };
    });
  });
  protected readonly anos = computed(() => {
    const min = Math.min(this.hoje.getFullYear(), ...[...this.feitos()].map(d => Number(d.slice(0, 4))));
    return Array.from({ length: this.hoje.getFullYear() - min + 1 }, (_, i) => min + i);
  });
  protected readonly serie = computed(() => {
    const seq = this.servico.checkin()?.sequencia ?? 0;
    return SERIE.flatMap(([chave, dias]) => {
      const c = this.catalogo().find(x => x.chave === chave);
      if (!c) return [];
      return [{ chave, dias, nome: c.nome, ganhou: !!c.concedidaEm, pct: Math.min(100, (seq * 100) / dias), medalha: previa({ ...c, texto: c.iconeTexto }, null) }];
    });
  });

  async iniciar(): Promise<void> {
    const s = await this.servico.statusCheckIn();
    if (!s.feitoHoje && s.disponivel) {
      const chave = 'omniflow.checkin.convite.' + (this.auth.usuario()?.id ?? '');
      try {
        if (localStorage.getItem(chave) !== chaveDia(this.hoje)) {
          localStorage.setItem(chave, chaveDia(this.hoje));
          this.abrir();
        }
      } catch {}
    }
  }

  protected alternar(): void {
    if (this.aberto()) this.fechar();
    else this.abrir();
  }

  protected abrir(): void {
    this.aberto.set(true);
    this.carregarDetalhe();
  }

  protected fechar(): void {
    this.aberto.set(false);
    this.hover.set(false);
    this.dicaLegenda.set(null);
  }

  protected entrar(e?: PointerEvent): void {
    if (e?.pointerType === 'touch') return;
    clearTimeout(this.espera);
    this.hover.set(true);
    this.carregarDetalhe();
  }

  protected sair(e?: PointerEvent): void {
    if (e?.pointerType === 'touch') return;
    clearTimeout(this.espera);
    this.espera = window.setTimeout(() => this.hover.set(false), 280);
  }

  protected focarDia(e: PointerEvent, data: Date): void {
    if (e.pointerType === 'touch') return;
    this.dicaLegenda.set(null);
    this.foco.set(data);
  }

  protected clicarDia(chave: string): void {
    this.dicaLegenda.set(null);
    this.fixado.set(this.fixado() === chave ? null : chave);
  }

  private async carregarDetalhe(): Promise<void> {
    const s = this.servico.checkin();
    if (!s || this.carregado === s.sequencia * 10 + (s.feitoHoje ? 1 : 0)) return;
    this.carregado = s.sequencia * 10 + (s.feitoHoje ? 1 : 0);
    const [dias, catalogo] = await Promise.all([this.servico.diasCheckIn().catch(() => []), this.servico.meuCatalogo().catch(() => [])]);
    this.feitos.set(new Set(dias.map(d => d.slice(0, 10))));
    this.catalogo.set(catalogo);
  }

  protected async fazer(): Promise<void> {
    this.fazendo.set(true);
    try {
      const s = await this.servico.fazerCheckIn();
      await this.carregarDetalhe();
      if (s.novas === 0)
        this.avisos.sucesso(`Check-in feito · ${s.sequencia} ${s.sequencia === 1 ? 'dia seguido' : 'dias seguidos'}. ` +
          (s.faltam !== null ? `Faltam ${s.faltam} ${s.faltam === 1 ? 'dia' : 'dias'} para a próxima insígnia da série.` : 'Você completou a série inteira.'));
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.fazendo.set(false);
    }
  }

  protected mover(n: number): void {
    const m = this.mes();
    this.mes.set(new Date(m.getFullYear(), m.getMonth() + n, 1));
    this.foco.set(null);
  }

  protected nomeMes(m: number): string {
    return MESES[m];
  }

  protected inicioMes(a: number, m: number): Date {
    return new Date(a, m, 1);
  }

  protected contar(a: number, m: number | null): number {
    const prefixo = m === null ? `${a}-` : `${a}-${String(m + 1).padStart(2, '0')}-`;
    return [...this.feitos()].filter(d => d.startsWith(prefixo)).length;
  }

  protected dataDe(chave: string): Date {
    const [a, m, d] = chave.split('-').map(Number);
    return new Date(a, m - 1, d);
  }

  private util(d: Date): boolean {
    return d.getDay() !== 0 && d.getDay() !== 6 && !this.feriados().has(chaveDia(d));
  }

  private ponte(d: Date): boolean {
    if (this.util(d) || this.feitos().has(chaveDia(d))) return false;
    let a = somar(d, -1);
    for (let i = 0; i < 30 && !this.util(a); i++) a = somar(a, -1);
    let p = somar(d, 1);
    for (let i = 0; i < 30 && !this.util(p); i++) p = somar(p, 1);
    return this.feitos().has(chaveDia(a)) && this.feitos().has(chaveDia(p));
  }

  protected detalhe(d: Date): string {
    const chave = chaveDia(d);
    let dia = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '');
    dia = dia.charAt(0).toUpperCase() + dia.slice(1);
    const feriado = this.feriados().get(chave);
    const feito = this.feitos().has(chave);
    const fds = d.getDay() === 0 || d.getDay() === 6;
    const o = feito && !this.util(d) ? `Check-in bônus${feriado ? ` · ${feriado}` : ' no fim de semana'}`
      : feito ? 'Check-in feito'
      : feriado ? `Feriado · ${feriado}`
      : d > this.hoje ? 'Ainda não chegou'
      : fds ? (this.ponte(d) ? 'Fim de semana · sequência mantida' : 'Fim de semana')
      : d.getTime() === this.hoje.getTime() ? 'Check-in de hoje aberto'
      : this.escudos().has(chave) ? 'Sem check-in · coberto pelo escudo'
      : 'Sem check-in';
    return `${dia} · ${o}`;
  }
}
