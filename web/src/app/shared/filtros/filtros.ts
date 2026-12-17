import { afterNextRender, ApplicationRef, Component, computed, DestroyRef, effect, ElementRef, forwardRef, inject, Injector, input, model, output, signal, untracked } from '@angular/core';
import { PreferenciasService } from '../../core/preferencias';
import { CampoData } from '../campo-data';
import { caixaSemZoom, telaSemZoom } from '../../core/aparencia';
import { Icone, NomeIcone } from '../icone';

export interface OpcaoFiltro {
  id: string;
  texto: string;
}

export interface Periodo {
  de: string;
  ate: string;
  rotulo: string;
}

export function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export function contem(texto: string | null | undefined, busca: string): boolean {
  return semAcento(texto ?? '').includes(semAcento(busca));
}

function iso(data: Date): string {
  return data.toLocaleDateString('sv-SE');
}

export function atalhosPeriodo(): Periodo[] {
  const hoje = new Date();
  const dias = (n: number) => new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - n);
  return [
    { rotulo: 'Hoje', de: iso(hoje), ate: iso(hoje) },
    { rotulo: 'Últimos 7 dias', de: iso(dias(6)), ate: iso(hoje) },
    { rotulo: 'Últimos 30 dias', de: iso(dias(29)), ate: iso(hoje) },
    { rotulo: 'Este mês', de: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), ate: iso(hoje) },
    { rotulo: 'Mês passado', de: iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), ate: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0)) },
    { rotulo: 'Este ano', de: iso(new Date(hoje.getFullYear(), 0, 1)), ate: iso(hoje) },
  ];
}

export function noPeriodo(data: string | null | undefined, periodo: Periodo | null): boolean {
  if (!periodo) return true;
  const dia = (data ?? '').slice(0, 10);
  return !!dia && dia >= periodo.de && dia <= periodo.ate;
}

@Component({
  selector: 'of-filtro-busca',
  template: `
    <label class="fbu">
      <span class="sr-only">{{ placeholder() }}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input type="search" [placeholder]="placeholder()" [value]="valor()" (input)="valor.set($any($event.target).value)" />
    </label>
  `,
  styles: `
    :host { flex: 1 1 260px; max-width: 420px; min-width: 0; }
    .fbu { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-solida); transition: border-color var(--t-3) var(--curva), box-shadow var(--t-3) var(--curva); }
    .fbu:focus-within { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .fbu svg { width: 16px; height: 16px; flex: none; fill: none; stroke: var(--tinta-2); stroke-width: 2; stroke-linecap: round; }
    .fbu input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--tinta); font: inherit; }
  `,
})
export class FiltroBusca {
  readonly placeholder = input('Buscar');
  readonly valor = model('');
}

@Component({
  selector: 'of-filtro-chip',
  imports: [Icone],
  host: { '[class.fch-oculto]': '!visivel()', '[style.order]': 'barra?.ordem(this) ?? null' },
  template: `
    <span class="fch" [class.fch-ativo]="!!resumo()" [class.fch-aberto]="aberto()">
      <button type="button" class="fch-botao" [attr.aria-expanded]="aberto()" (click)="aberto() ? fechar() : abrir(false)">
        @if (icone()) { <of-icone class="fch-icone" [nome]="icone()!" /> }
        <span class="fch-rotulo" [class.sr-only]="!!resumo()">{{ rotulo() }}</span>
        @if (resumo()) { <strong class="fch-valor">{{ resumo() }}</strong> }
        <svg class="fch-seta" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      @if (resumo()) {
        <button type="button" class="fch-limpar" [attr.aria-label]="'Limpar filtro ' + rotulo()" (click)="limpar.emit()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      }
      @if (aberto()) {
        <span class="fch-fora" (click)="fechar()" aria-hidden="true"></span>
        <div class="fch-pop pop-entrar" role="dialog" [attr.aria-label]="rotulo()" [style.top.px]="posicao().top" [style.left.px]="posicao().left" (keydown.escape)="fechar()">
          <div class="fch-cab">
            <span class="fch-ico"><of-icone [nome]="icone() ?? 'funil'" /></span>
            <strong>{{ rotulo() }}</strong>
            <button type="button" class="fch-fechar" aria-label="Fechar" (click)="fechar()"><of-icone nome="x" /></button>
          </div>
          <ng-content />
        </div>
      }
    </span>
  `,
  styles: `
    :host(.fch-oculto) { display: none; }
    .fch { position: relative; display: inline-flex; align-items: center; height: 38px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-solida); transition: border-color var(--t-2) var(--curva), background var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva); }
    .fch:hover { border-color: var(--tinta-2); }
    .fch-aberto { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .fch-ativo { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda)); background: var(--ciano-fundo); }
    .fch-botao { display: inline-flex; align-items: center; gap: 6px; height: 100%; padding: 0 10px 0 12px; border: 0; background: transparent; color: var(--tinta); font: inherit; cursor: pointer; max-width: 220px; }
    .fch-ativo .fch-botao { color: var(--acao); }
    .fch-icone { flex: none; font-size: 14px; color: var(--tinta-2); }
    .fch-ativo .fch-icone { color: var(--acao); }
    .fch-cab { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; padding: 2px 2px 8px; border-bottom: 1px solid var(--borda); }
    .fch-cab strong { flex: 1; font-size: 13.5px; font-weight: 600; }
    .fch-fechar { display: grid; place-items: center; width: 28px; height: 28px; border: 0; border-radius: 7px; background: transparent; color: var(--tinta-2); font-size: 15px; cursor: pointer; }
    .fch-fechar:hover { background: var(--hover); color: var(--tinta); }
    .fch-ico { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border-radius: 8px; background: var(--ciano-fundo); color: var(--acao); font-size: 14px; }
    .fch-valor { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .fch-seta { width: 14px; height: 14px; flex: none; fill: none; stroke: var(--tinta-2); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: rotate var(--t-3) var(--curva); }
    .fch-aberto .fch-seta { rotate: 180deg; }
    .fch-limpar { display: grid; place-items: center; height: 100%; padding: 0 9px 0 2px; border: 0; background: transparent; color: var(--acao); cursor: pointer; }
    .fch-limpar svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
    .fch-limpar:hover { color: var(--erro); }
    .fch-fora { position: fixed; inset: 0; z-index: 67; background: rgba(14, 20, 24, .18); }
    .fch-pop { position: fixed; z-index: 68; width: 300px; max-width: calc(100vw / var(--zoom, 1) - 24px); max-height: calc(var(--vvh, 100dvh) - 24px); overflow-y: auto; padding: 8px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); }
    @media (max-width: 700px) { .fch-pop { top: auto !important; left: 10px !important; right: 10px; bottom: max(10px, env(safe-area-inset-bottom)); width: auto; max-width: none; } }
  `,
})
export class FiltroChip {
  protected readonly barra = inject(forwardRef(() => BarraFiltros), { optional: true });
  readonly rotulo = input.required<string>();
  readonly icone = input<NomeIcone | null>(null);
  readonly dica = input<string | null>(null);
  readonly resumo = input<string | null>(null);
  readonly chave = input<string | null>(null);
  readonly padrao = input(true);
  readonly limpar = output<void>();
  readonly aberto = signal(false);
  readonly chamado = signal(false);
  protected readonly posicao = signal({ top: 0, left: 0 });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly visivel = computed(() => !this.barra || !this.chave() || (!this.barra.movel() && this.barra.naBarra(this)) || !!this.resumo() || this.chamado());

  constructor() {
    let largura = innerWidth;
    const aoRedimensionar = () => {
      if (Math.abs(innerWidth - largura) > 2) {
        largura = innerWidth;
        if (this.aberto()) this.fechar();
      }
    };
    addEventListener('resize', aoRedimensionar);
    const destruir = inject(DestroyRef);
    destruir.onDestroy(() => removeEventListener('resize', aoRedimensionar));
    if (!this.barra) return;
    this.barra.registrar(this);
    destruir.onDestroy(() => this.barra?.remover(this));
  }

  abrir(chamado = true): void {
    if (chamado) this.chamado.set(true);
    const posicionar = () => {
      const caixa = caixaSemZoom(this.host);
      const tela = telaSemZoom();
      const largura = tela.largura <= 700 ? tela.largura - 20 : 300;
      this.posicao.set({
        top: Math.max(8, Math.min(caixa.bottom + 6, tela.altura - 260)),
        left: Math.max(10, Math.min(caixa.left, tela.largura - largura - 10)),
      });
      this.aberto.set(true);
    };
    if (this.host.getClientRects().length) posicionar();
    else afterNextRender({ read: posicionar }, { injector: this.injector });
  }

  protected fechar(): void {
    this.aberto.set(false);
    this.chamado.set(false);
  }
}

@Component({
  selector: 'of-barra-filtros',
  imports: [Icone],
  template: `
    <div class="bfl">
      <ng-content />
      @if (chips().length) {
        <span class="bfl-ancora">
          <button type="button" class="bfl-botao" [class.bfl-botao-ativo]="contagemBotao() > 0" aria-haspopup="dialog" [attr.aria-expanded]="menuAberto()" (click)="alternarMenu()">
            <of-icone nome="funil" />
            <span>{{ movel() || !grupos()[0].itens.length ? 'Filtrar' : 'Mais filtros' }}</span>
            @if (contagemBotao() > 0) { <span class="bfl-n num">{{ contagemBotao() }}</span> }
          </button>
          @if (menuAberto()) {
            <span class="bfl-fora" (click)="fecharMenu()" aria-hidden="true"></span>
            <div class="bfl-menu pop-entrar" role="dialog" aria-label="Filtros" (keydown.escape)="fecharMenu()">
              @for (grupo of grupos(); track grupo.titulo) {
                <div class="bfl-grupo" [class.bfl-alvo]="personalizando() && alvo() === grupo.naBarra"
                  (dragover)="sobre($event, grupo.naBarra, null)" (dragleave)="sair($event)" (drop)="soltar($event)">
                <p class="bfl-secao">{{ grupo.titulo }}</p>
                @for (f of grupo.itens; track f.chave()) {
                  <div class="bfl-linha" [class.bfl-arrastavel]="personalizando()" [class.bfl-arrastando]="arrastando() === f.chave()"
                    [class.bfl-antes]="personalizando() && antesDe() === f.chave() && arrastando() !== f.chave()"
                    [style.view-transition-name]="personalizando() ? 'bfl-' + f.chave() : null"
                    [attr.draggable]="personalizando()" (dragstart)="iniciar($event, f)" (dragend)="terminar()" (dragover)="sobre($event, grupo.naBarra, f.chave())">
                    @if (personalizando()) { <span class="bfl-alca" aria-hidden="true"><of-icone nome="arrastar" /></span> }
                    <button type="button" class="bfl-abrir" [disabled]="personalizando()" (click)="abrir(f)">
                      <span class="bfl-ico"><of-icone [nome]="f.icone() ?? 'funil'" /></span>
                      <span class="bfl-texto">
                        <b>{{ f.rotulo() }}</b>
                        <small [class.bfl-valor]="!!f.resumo()">{{ f.resumo() || f.dica() || 'Qualquer' }}</small>
                      </span>
                      @if (!personalizando()) { <of-icone class="bfl-seta" nome="direita" /> }
                    </button>
                    @if (personalizando()) {
                      @if (grupo.naBarra) {
                        <button type="button" class="bfl-mover" [attr.aria-label]="'Subir ' + f.rotulo()" (click)="deslocar(f, -1)"><of-icone nome="acima" /></button>
                        <button type="button" class="bfl-mover" [attr.aria-label]="'Descer ' + f.rotulo()" (click)="deslocar(f, 1)"><of-icone nome="abaixo" /></button>
                      }
                      <button type="button" class="bfl-fixar" [class.bfl-fixado]="grupo.naBarra" [attr.data-dica]="grupo.naBarra ? 'Tirar da barra' : 'Fixar na barra'"
                        [attr.aria-label]="(grupo.naBarra ? 'Tirar da barra: ' : 'Fixar na barra: ') + f.rotulo()" (click)="alternarFixo(f)">
                        <of-icone [nome]="grupo.naBarra ? 'x' : 'mais'" />
                      </button>
                    }
                  </div>
                } @empty {
                  <p class="bfl-vazio">{{ grupo.naBarra ? (personalizando() ? 'Arraste um filtro para cá para fixá-lo na barra.' : 'Nenhum filtro fixo. Personalize para trazer filtros para a barra.') : (personalizando() ? 'Arraste um filtro para cá para guardá-lo no menu.' : 'Todos os filtros estão na barra.') }}</p>
                }
                </div>
              }
              <div class="bfl-rodape">
                @if (personalizando()) {
                  <button type="button" class="bfl-acao bfl-acao-on" (click)="personalizando.set(false)"><of-icone nome="check" /> Concluir personalização</button>
                  <button type="button" class="bfl-acao" (click)="redefinir()"><of-icone nome="restaurar" /> Redefinir</button>
                } @else {
                  <button type="button" class="bfl-acao" (click)="personalizando.set(true)"><of-icone nome="editar" /> Personalizar</button>
                }
              </div>
            </div>
          }
        </span>
      }
      @if (podeLimpar()) {
        <button type="button" class="bfl-limpar" (click)="limpar.emit()"><of-icone nome="x" /> Limpar</button>
      }
    </div>
  `,
  styles: `
    :host { display: contents; }
    .bfl { display: contents; }
    .bfl-ancora { position: relative; display: inline-flex; }
    .bfl-botao { position: relative; height: 38px; display: inline-flex; align-items: center; gap: 6px; padding: 0 12px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-solida); color: var(--tinta); font: inherit; cursor: pointer; transition: border-color var(--t-2) var(--curva), color var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva); }
    .bfl-botao of-icone { font-size: 14px; color: var(--tinta-2); }
    .bfl-botao:hover { border-color: var(--tinta-2); }
    .bfl-botao[aria-expanded="true"] { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .bfl-botao-ativo { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda)); background: var(--ciano-fundo); color: var(--acao); }
    .bfl-botao-ativo of-icone { color: var(--acao); }
    .bfl-n { min-width: 20px; height: 20px; padding: 0 6px; display: grid; place-items: center; border-radius: 999px; background: var(--primario); color: var(--primario-texto); font-size: 11.5px; font-weight: 700; }
    .bfl-fora { position: fixed; inset: 0; z-index: 67; background: rgba(14, 20, 24, .18); }
    .bfl-menu { position: absolute; z-index: 68; top: calc(100% + 6px); right: 0; width: 320px; max-width: calc(100vw / var(--zoom, 1) - 24px); max-height: min(500px, calc(var(--vvh, 100dvh) - 32px)); overflow-y: auto; display: flex; flex-direction: column; gap: 2px; padding: 8px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); scrollbar-width: thin; }
    .bfl-secao { display: flex; align-items: center; gap: 10px; padding: 8px 6px 4px; font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--tinta-2); }
    .bfl-secao::after { content: ""; flex: 1; height: 1px; background: var(--borda); }
    .bfl-linha { display: flex; align-items: center; gap: 4px; border-radius: 8px; transition: background var(--t-2) var(--curva); }
    .bfl-linha:hover { background: var(--hover); }
    .bfl-grupo { display: flex; flex-direction: column; gap: 2px; border-radius: 10px; transition: background var(--t-3) var(--curva); }
    .bfl-alvo { background: color-mix(in srgb, var(--ciano-fundo) 60%, transparent); }
    .bfl-alvo .bfl-secao::after { background: var(--acao); }
    .bfl-alvo .bfl-vazio { border-color: var(--acao); color: var(--acao); }
    .bfl-arrastavel { cursor: grab; }
    .bfl-arrastavel:active { cursor: grabbing; }
    .bfl-arrastando { opacity: .4; }
    .bfl-antes { box-shadow: inset 0 2px 0 var(--acao); }
    .bfl-alca { flex: none; display: grid; place-items: center; width: 16px; margin-left: 2px; color: var(--tinta-2); font-size: 14px; }
    .bfl-abrir { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 6px; border: 0; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; }
    .bfl-abrir:disabled { cursor: default; color: var(--tinta); }
    .bfl-ico { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border-radius: 8px; background: var(--ciano-fundo); color: var(--acao); font-size: 15px; }
    .bfl-texto { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .bfl-texto b { font-size: 13.5px; font-weight: 500; }
    .bfl-texto small { font-size: 12px; color: var(--tinta-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bfl-texto .bfl-valor { color: var(--acao); font-weight: 600; }
    .bfl-seta { flex: none; font-size: 14px; color: var(--tinta-2); }
    .bfl-mover { width: 26px; height: 28px; flex: none; display: grid; place-items: center; border: 1px solid var(--borda-forte); border-radius: 7px; background: var(--superficie-solida); color: var(--tinta-2); font-size: 12px; cursor: pointer; }
    .bfl-mover:hover { border-color: var(--acao); color: var(--acao); }
    .bfl-fixar { width: 28px; height: 28px; flex: none; display: grid; place-items: center; margin-right: 4px; border: 1px solid var(--borda-forte); border-radius: 7px; background: var(--superficie-solida); color: var(--tinta-2); font-size: 13px; cursor: pointer; transition: border-color var(--t-2) var(--curva), color var(--t-2) var(--curva), background var(--t-2) var(--curva); }
    .bfl-fixar:hover { border-color: var(--acao); color: var(--acao); }
    .bfl-fixado:hover { border-color: var(--erro); background: var(--erro-fundo); color: var(--erro); }
    .bfl-vazio { margin: 2px; padding: 10px; border: 1px dashed var(--borda-forte); border-radius: 8px; font-size: 12px; text-align: center; color: var(--tinta-2); }
    .bfl-rodape { display: flex; flex-direction: column; gap: 2px; margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--borda); }
    .bfl-acao { display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 13px; font-weight: 500; text-align: left; cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .bfl-acao:hover { background: var(--hover); color: var(--tinta); }
    .bfl-acao-on { color: var(--acao); font-weight: 600; }
    .bfl-limpar { display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 10px; border: 0; border-radius: 9px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 14.5px; cursor: pointer; transition: color var(--t-2) var(--curva), background var(--t-2) var(--curva); }
    .bfl-limpar:hover { color: var(--erro); background: var(--erro-fundo); }
    @media (max-width: 700px) { .bfl-menu { position: fixed; left: 10px; right: 10px; top: auto; bottom: max(10px, env(safe-area-inset-bottom)); width: auto; max-width: none; max-height: calc(var(--vvh, 100dvh) - 24px); } }
  `,
})
export class BarraFiltros {
  private readonly preferencias = inject(PreferenciasService);
  private readonly app = inject(ApplicationRef);
  readonly chave = input.required<string>();
  readonly podeLimpar = input(false);
  readonly limpar = output<void>();
  protected readonly chips = signal<FiltroChip[]>([]);
  private readonly fixados = signal<string[] | null>(null);
  protected readonly menuAberto = signal(false);
  protected readonly personalizando = signal(false);
  protected readonly grupos = computed(() => {
    const naBarra = this.chips().filter(c => this.naBarra(c)).sort((a, b) => (this.ordem(a) ?? 0) - (this.ordem(b) ?? 0));
    return [
      { titulo: 'Na barra', naBarra: true, itens: naBarra },
      { titulo: 'No menu', naBarra: false, itens: this.chips().filter(c => !naBarra.includes(c)) },
    ];
  });
  protected readonly arrastando = signal<string | null>(null);
  protected readonly alvo = signal<boolean | null>(null);
  protected readonly antesDe = signal<string | null>(null);
  readonly movel = signal(typeof matchMedia !== 'undefined' && matchMedia('(max-width: 700px)').matches);
  protected readonly ocultosAtivos = computed(() => this.chips().filter(c => !this.naBarra(c) && !!c.resumo()).length);
  protected readonly contagemBotao = computed(() => (this.movel() ? this.chips().filter(c => !!c.resumo()).length : this.ocultosAtivos()));

  constructor() {
    if (typeof matchMedia !== 'undefined') {
      const mq = matchMedia('(max-width: 700px)');
      const aoMudar = (e: MediaQueryListEvent) => this.movel.set(e.matches);
      mq.addEventListener('change', aoMudar);
      inject(DestroyRef).onDestroy(() => mq.removeEventListener('change', aoMudar));
    }
    effect(() => {
      const chave = this.chave();
      untracked(() => this.preferencias.lerJson<string[]>(`${chave}.filtros`).then(lista => this.fixados.set(Array.isArray(lista) ? lista : null)));
    });
  }

  registrar(chip: FiltroChip): void {
    this.chips.update(lista => [...lista, chip]);
  }

  remover(chip: FiltroChip): void {
    this.chips.update(lista => lista.filter(c => c !== chip));
  }

  naBarra(chip: FiltroChip): boolean {
    const fixados = this.fixados();
    const chave = chip.chave();
    return !chave || (fixados ? fixados.includes(chave) : chip.padrao());
  }

  protected alternarMenu(): void {
    this.menuAberto.update(aberto => !aberto);
    this.personalizando.set(false);
  }

  protected fecharMenu(): void {
    this.menuAberto.set(false);
    this.personalizando.set(false);
  }

  protected abrir(chip: FiltroChip): void {
    this.fecharMenu();
    chip.abrir();
  }

  ordem(chip: FiltroChip): number | null {
    const fixados = this.fixados();
    const chave = chip.chave();
    if (!fixados || !chave) return null;
    const i = fixados.indexOf(chave);
    return i < 0 ? null : i;
  }

  protected alternarFixo(chip: FiltroChip): void {
    this.mover(chip.chave()!, !this.naBarra(chip), null);
  }

  protected deslocar(chip: FiltroChip, passo: -1 | 1): void {
    const chave = chip.chave();
    if (!chave) return;
    const itens = this.grupos()[0].itens.map(c => c.chave()!);
    const i = itens.indexOf(chave);
    const destino = i + passo;
    if (i < 0 || destino < 0 || destino >= itens.length) return;
    const novos = [...itens];
    [novos[i], novos[destino]] = [novos[destino], novos[i]];
    this.fixados.set(novos);
    this.preferencias.gravar(`${this.chave()}.filtros`, novos);
  }

  protected iniciar(evento: DragEvent, chip: FiltroChip): void {
    if (!this.personalizando()) return;
    evento.dataTransfer?.setData('text/plain', chip.chave()!);
    if (evento.dataTransfer) evento.dataTransfer.effectAllowed = 'move';
    this.arrastando.set(chip.chave());
  }

  protected sobre(evento: DragEvent, naBarra: boolean, antesDe: string | null): void {
    if (!this.arrastando()) return;
    evento.preventDefault();
    if (antesDe !== null) evento.stopPropagation();
    this.alvo.set(naBarra);
    this.antesDe.set(antesDe);
  }

  protected sair(evento: DragEvent): void {
    const grupo = evento.currentTarget as HTMLElement;
    if (!grupo.contains(evento.relatedTarget as Node | null)) {
      this.alvo.set(null);
      this.antesDe.set(null);
    }
  }

  protected soltar(evento: DragEvent): void {
    evento.preventDefault();
    const chave = this.arrastando();
    const alvo = this.alvo();
    if (chave && alvo !== null) this.mover(chave, alvo, this.antesDe());
    this.terminar();
  }

  protected terminar(): void {
    this.arrastando.set(null);
    this.alvo.set(null);
    this.antesDe.set(null);
  }

  private mover(chave: string, paraBarra: boolean, antesDe: string | null): void {
    const atuais = this.grupos()[0].itens.map(c => c.chave()!).filter(c => c !== chave);
    let novos = atuais;
    if (paraBarra) {
      const i = antesDe ? atuais.indexOf(antesDe) : -1;
      novos = i < 0 ? [...atuais, chave] : [...atuais.slice(0, i), chave, ...atuais.slice(i)];
    }
    const aplicar = () => this.fixados.set(novos);
    if ('startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('sem-animacao')) {
      document.startViewTransition(() => {
        aplicar();
        this.app.tick();
      }).ready.catch(() => {});
    } else aplicar();
    this.preferencias.gravar(`${this.chave()}.filtros`, novos);
  }

  protected redefinir(): void {
    this.fixados.set(null);
    this.preferencias.gravar(`${this.chave()}.filtros`, null);
  }
}

@Component({
  selector: 'of-filtro-opcoes',
  imports: [Icone],
  template: `
    <div class="fop">
      <label class="fop-busca">
        <of-icone nome="lupa" />
        <input type="search" [placeholder]="'Buscar ' + (chip?.rotulo() ?? 'opção').toLowerCase()" [value]="busca()" (input)="busca.set($any($event.target).value)" />
      </label>
      <div class="fop-acoes">
        <button type="button" (click)="marcarVisiveis()">Marcar {{ busca() ? 'encontrados' : 'todos' }}</button>
        @if (marcados().length) { <button type="button" (click)="marcados.set([])">Limpar</button> }
        <span class="num">{{ marcados().length }} de {{ opcoes().length }}</span>
      </div>
      <div class="fop-lista" role="listbox" aria-multiselectable="true">
        @for (opcao of visiveis(); track opcao.id) {
          @let marcado = marcados().includes(opcao.id);
          <button type="button" role="option" class="fop-opcao" [class.fop-on]="marcado" [attr.aria-selected]="marcado" (click)="alternar(opcao.id)">
            <span class="fop-caixa">@if (marcado) { <of-icone nome="check" /> }</span>
            <span class="fop-texto">{{ opcao.texto }}</span>
          </button>
        } @empty {
          <p class="fop-vazio">Nada encontrado.</p>
        }
      </div>
    </div>
  `,
  styles: `
    .fop { display: flex; flex-direction: column; gap: 6px; }
    .fop-busca { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px; border: 1px solid var(--borda-forte); border-radius: 8px; background: var(--campo-fundo); color: var(--tinta-2); transition: border-color var(--t-2) var(--curva); }
    .fop-busca:focus-within { border-color: var(--acao); }
    .fop-busca of-icone { font-size: 14px; flex: none; }
    .fop-busca input { flex: 1; min-width: 0; border: 0; background: none; color: var(--tinta); font: inherit; font-size: 13.5px; outline: none; }
    .fop-acoes { display: flex; align-items: center; gap: 10px; padding: 2px 4px; font-size: 12.5px; color: var(--tinta-2); }
    .fop-acoes button { border: 0; background: transparent; color: var(--acao); font: inherit; font-weight: 600; cursor: pointer; padding: 0; }
    .fop-acoes span { margin-left: auto; }
    .fop-lista { max-height: min(300px, 45vh); overflow-y: auto; display: flex; flex-direction: column; gap: 1px; scrollbar-width: thin; }
    .fop-opcao { display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 8px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; font-size: 13.5px; text-align: left; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .fop-opcao:hover, .fop-opcao:focus-visible { background: var(--hover); outline: none; }
    .fop-on { color: var(--acao); font-weight: 600; }
    .fop-caixa { width: 18px; height: 18px; flex: none; display: grid; place-items: center; border: 1.5px solid var(--borda-forte); border-radius: 5px; background: var(--superficie-solida); font-size: 12px; transition: background var(--t-2) var(--curva), border-color var(--t-2) var(--curva); }
    .fop-on .fop-caixa { border-color: var(--primario); background: var(--primario); color: var(--primario-texto); }
    .fop-texto { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fop-vazio { padding: 10px 8px; font-size: 13px; color: var(--tinta-2); }
  `,
})
export class FiltroOpcoes {
  readonly opcoes = input.required<OpcaoFiltro[]>();
  protected readonly chip = inject(FiltroChip, { optional: true });
  readonly marcados = model<string[]>([]);
  protected readonly busca = signal('');
  protected readonly visiveis = computed(() => this.opcoes().filter(o => contem(o.texto, this.busca())));

  protected alternar(id: string): void {
    this.marcados.update(lista => (lista.includes(id) ? lista.filter(i => i !== id) : [...lista, id]));
  }

  protected marcarVisiveis(): void {
    this.marcados.update(lista => [...new Set([...lista, ...this.visiveis().map(o => o.id)])]);
  }
}

@Component({
  selector: 'of-filtro-periodo',
  imports: [CampoData],
  template: `
    <div class="fpe">
      <div class="fpe-atalhos">
        @for (atalho of atalhos; track atalho.rotulo) {
          <button type="button" [class.fpe-ativo]="periodo()?.rotulo === atalho.rotulo" (click)="periodo.set(atalho)">{{ atalho.rotulo }}</button>
        }
      </div>
      <div class="fpe-livre">
        <label class="campo"><span>De</span><of-data rotulo="De" [(valor)]="de" /></label>
        <label class="campo"><span>Até</span><of-data rotulo="Até" [(valor)]="ate" /></label>
        <button type="button" class="btn btn-primario" [disabled]="!de() || !ate() || de() > ate()" (click)="aplicarLivre()">Aplicar</button>
      </div>
    </div>
  `,
  styles: `
    .fpe { display: flex; flex-direction: column; gap: 10px; }
    .fpe-atalhos { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
    .fpe-atalhos button { padding: 8px 10px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .fpe-atalhos button:hover { background: var(--hover); }
    .fpe-atalhos .fpe-ativo { background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .fpe-livre { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding-top: 10px; border-top: 1px solid var(--borda); }
    .fpe-livre .btn { grid-column: 1 / -1; }
    @media (max-width: 420px) { .fpe-atalhos, .fpe-livre { grid-template-columns: 1fr; } }
  `,
})
export class FiltroPeriodo {
  readonly periodo = model<Periodo | null>(null);
  protected readonly atalhos = atalhosPeriodo();
  protected readonly de = signal('');
  protected readonly ate = signal('');

  protected aplicarLivre(): void {
    const [a, d] = [this.de().split('-').reverse().join('/').slice(0, 5), this.ate().split('-').reverse().join('/').slice(0, 5)];
    this.periodo.set({ de: this.de(), ate: this.ate(), rotulo: `${a} – ${d}` });
  }
}

export function resumoOpcoes(opcoes: OpcaoFiltro[], marcados: string[]): string | null {
  if (marcados.length === 0) return null;
  const primeiro = opcoes.find(o => o.id === marcados[0])?.texto ?? '';
  return marcados.length === 1 ? primeiro : `${primeiro} +${marcados.length - 1}`;
}
