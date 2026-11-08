import { Component, computed, DestroyRef, effect, forwardRef, inject, input, model, output, signal, untracked } from '@angular/core';
import { PreferenciasService } from '../../core/preferencias';
import { CampoData } from '../campo-data';
import { Icone } from '../icone';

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
    .fbu { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-solida); transition: border-color .2s var(--curva), box-shadow .2s var(--curva); }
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
  host: { '[class.fch-oculto]': '!visivel()' },
  template: `
    <span class="fch" [class.fch-ativo]="!!resumo()" [class.fch-aberto]="aberto()">
      <button type="button" class="fch-botao" [attr.aria-expanded]="aberto()" (click)="aberto.set(!aberto())">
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
        <div class="fch-pop pop-entrar" role="dialog" [attr.aria-label]="rotulo()" (keydown.escape)="fechar()">
          <ng-content />
        </div>
      }
    </span>
  `,
  styles: `
    :host(.fch-oculto) { display: none; }
    .fch { position: relative; display: inline-flex; align-items: center; height: 38px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-solida); transition: border-color .15s var(--curva), background .15s var(--curva), box-shadow .15s var(--curva); }
    .fch:hover { border-color: var(--tinta-2); }
    .fch-aberto { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .fch-ativo { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda)); background: var(--ciano-fundo); }
    .fch-botao { display: inline-flex; align-items: center; gap: 6px; height: 100%; padding: 0 10px 0 12px; border: 0; background: transparent; color: var(--tinta); font: inherit; cursor: pointer; max-width: 220px; }
    .fch-ativo .fch-botao { color: var(--acao); }
    .fch-valor { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .fch-seta { width: 14px; height: 14px; flex: none; fill: none; stroke: var(--tinta-2); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: rotate .2s var(--curva); }
    .fch-aberto .fch-seta { rotate: 180deg; }
    .fch-limpar { display: grid; place-items: center; height: 100%; padding: 0 9px 0 2px; border: 0; background: transparent; color: var(--acao); cursor: pointer; }
    .fch-limpar svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
    .fch-limpar:hover { color: var(--erro); }
    .fch-fora { position: fixed; inset: 0; z-index: 40; }
    .fch-pop { position: absolute; z-index: 41; top: calc(100% + 6px); left: 0; width: 300px; max-width: calc(100vw - 32px); padding: 8px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); }
    @media (max-width: 700px) { .fch-pop { position: fixed; left: 16px; right: 16px; top: auto; width: auto; } }
  `,
})
export class FiltroChip {
  private readonly barra = inject(forwardRef(() => BarraFiltros), { optional: true });
  readonly rotulo = input.required<string>();
  readonly resumo = input<string | null>(null);
  readonly chave = input<string | null>(null);
  readonly padrao = input(true);
  readonly limpar = output<void>();
  readonly aberto = signal(false);
  readonly chamado = signal(false);
  protected readonly visivel = computed(() => !this.barra || !this.chave() || this.barra.naBarra(this) || !!this.resumo() || this.chamado());

  constructor() {
    if (!this.barra) return;
    this.barra.registrar(this);
    inject(DestroyRef).onDestroy(() => this.barra?.remover(this));
  }

  abrir(): void {
    this.chamado.set(true);
    this.aberto.set(true);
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
          <button type="button" class="bfl-botao" [class.bfl-botao-ativo]="ocultosAtivos() > 0" aria-haspopup="dialog" [attr.aria-expanded]="menuAberto()"
            data-dica="Filtros&#10;Abra os que estão fora da barra ou personalize a barra" (click)="alternarMenu()">
            <of-icone nome="ajustes" />
            @if (ocultosAtivos() > 0) { <span class="bfl-n num">{{ ocultosAtivos() }}</span> }
          </button>
          @if (menuAberto()) {
            <span class="bfl-fora" (click)="fecharMenu()" aria-hidden="true"></span>
            <div class="bfl-menu pop-entrar" role="dialog" aria-label="Filtros" (keydown.escape)="fecharMenu()">
              <div class="bfl-topo">
                <b>{{ personalizando() ? 'Personalizar a barra' : 'Filtros' }}</b>
                <small>{{ personalizando() ? 'Fixe os filtros que você mais usa. A escolha fica salva para você.' : 'Clique num filtro para abrir.' }}</small>
              </div>
              @for (grupo of grupos(); track grupo.titulo) {
                @if (grupo.itens.length || personalizando()) {
                  <p class="bfl-secao">{{ grupo.titulo }}</p>
                  @for (f of grupo.itens; track f.chave()) {
                    <div class="bfl-linha" [class.bfl-linha-ativa]="!!f.resumo()">
                      <button type="button" class="bfl-abrir" [disabled]="personalizando()" (click)="abrir(f)">
                        <span>{{ f.rotulo() }}</span>
                        @if (f.resumo()) { <small>{{ f.resumo() }}</small> }
                      </button>
                      @if (personalizando()) {
                        <button type="button" class="bfl-fixar" [class.bfl-fixado]="grupo.naBarra"
                          [attr.aria-label]="(grupo.naBarra ? 'Tirar da barra: ' : 'Fixar na barra: ') + f.rotulo()" (click)="alternarFixo(f)">
                          <of-icone [nome]="grupo.naBarra ? 'menos' : 'pino'" />
                          <span>{{ grupo.naBarra ? 'Tirar' : 'Fixar' }}</span>
                        </button>
                      }
                    </div>
                  } @empty {
                    <p class="bfl-vazio">{{ grupo.naBarra ? 'Nenhum filtro fixado.' : 'Todos os filtros estão na barra.' }}</p>
                  }
                }
              }
              <div class="bfl-rodape">
                @if (personalizando()) {
                  <button type="button" class="btn btn-fantasma" (click)="redefinir()"><of-icone nome="restaurar" /> Redefinir</button>
                  <button type="button" class="btn btn-primario" (click)="personalizando.set(false)"><of-icone nome="check" /> Concluir</button>
                } @else {
                  <button type="button" class="btn" (click)="personalizando.set(true)"><of-icone nome="ajustes" /> Personalizar</button>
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
    .bfl-botao { position: relative; width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-solida); color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: border-color .15s var(--curva), color .15s var(--curva), box-shadow .15s var(--curva); }
    .bfl-botao:hover, .bfl-botao[aria-expanded="true"] { border-color: var(--acao); color: var(--acao); }
    .bfl-botao[aria-expanded="true"] { box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .bfl-botao-ativo { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda)); background: var(--ciano-fundo); color: var(--acao); }
    .bfl-n { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; display: grid; place-items: center; border-radius: 999px; background: var(--primario); color: var(--primario-texto); font-size: 10.5px; font-weight: 700; }
    .bfl-fora { position: fixed; inset: 0; z-index: 40; }
    .bfl-menu { position: absolute; z-index: 41; top: calc(100% + 6px); right: 0; width: 320px; max-width: calc(100vw - 32px); max-height: min(480px, 70vh); overflow-y: auto; display: flex; flex-direction: column; padding: 8px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); scrollbar-width: thin; }
    .bfl-topo { display: flex; flex-direction: column; gap: 2px; padding: 6px 8px 8px; }
    .bfl-topo b { font-size: 14px; font-weight: 650; }
    .bfl-topo small { font-size: 12px; color: var(--tinta-2); }
    .bfl-secao { margin: 8px 8px 4px; font-size: 10.5px; font-weight: 700; letter-spacing: .07em; text-transform: uppercase; color: var(--tinta-2); }
    .bfl-linha { display: flex; align-items: center; gap: 6px; border-radius: 8px; transition: background .15s var(--curva); }
    .bfl-linha:hover { background: var(--hover); }
    .bfl-abrir { flex: 1; min-width: 0; display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 8px; border: 0; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; }
    .bfl-abrir:disabled { cursor: default; }
    .bfl-abrir small { font-size: 12px; font-weight: 600; color: var(--acao); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bfl-fixar { display: inline-flex; align-items: center; gap: 5px; height: 28px; margin-right: 4px; padding: 0 9px; border: 1px solid var(--borda-forte); border-radius: 7px; background: var(--superficie-solida); color: var(--tinta-2); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; transition: border-color .15s var(--curva), color .15s var(--curva); }
    .bfl-fixar:hover { border-color: var(--acao); color: var(--acao); }
    .bfl-fixado:hover { border-color: var(--erro); color: var(--erro); }
    .bfl-vazio { padding: 6px 8px; font-size: 12.5px; color: var(--tinta-2); }
    .bfl-rodape { display: flex; justify-content: flex-end; gap: 6px; margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--borda); }
    .bfl-limpar { display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 10px; border: 0; border-radius: 9px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 13px; cursor: pointer; transition: color .15s var(--curva), background .15s var(--curva); }
    .bfl-limpar:hover { color: var(--erro); background: var(--erro-fundo); }
    @media (max-width: 700px) { .bfl-menu { position: fixed; left: 16px; right: 16px; top: auto; bottom: 16px; width: auto; } }
  `,
})
export class BarraFiltros {
  private readonly preferencias = inject(PreferenciasService);
  readonly chave = input.required<string>();
  readonly podeLimpar = input(false);
  readonly limpar = output<void>();
  protected readonly chips = signal<FiltroChip[]>([]);
  private readonly fixados = signal<string[] | null>(null);
  protected readonly menuAberto = signal(false);
  protected readonly personalizando = signal(false);
  protected readonly grupos = computed(() => {
    const naBarra = this.chips().filter(c => this.naBarra(c));
    return [
      { titulo: 'Na barra', naBarra: true, itens: naBarra },
      { titulo: 'No menu', naBarra: false, itens: this.chips().filter(c => !naBarra.includes(c)) },
    ];
  });
  protected readonly ocultosAtivos = computed(() => this.chips().filter(c => !this.naBarra(c) && !!c.resumo()).length);

  constructor() {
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

  protected alternarFixo(chip: FiltroChip): void {
    const atuais = this.chips().filter(c => this.naBarra(c)).map(c => c.chave()!);
    const chave = chip.chave()!;
    const novos = atuais.includes(chave) ? atuais.filter(c => c !== chave) : [...atuais, chave];
    this.fixados.set(novos);
    this.preferencias.gravar(`${this.chave()}.filtros`, novos);
  }

  protected redefinir(): void {
    this.fixados.set(null);
    this.preferencias.gravar(`${this.chave()}.filtros`, null);
  }
}

@Component({
  selector: 'of-filtro-opcoes',
  template: `
    <div class="fop">
      @if (opcoes().length > 6) {
        <input class="fop-busca" type="search" placeholder="Procurar" [value]="busca()" (input)="busca.set($any($event.target).value)" />
      }
      <div class="fop-acoes">
        <button type="button" (click)="marcarVisiveis()">Marcar {{ busca() ? 'encontrados' : 'todos' }}</button>
        <button type="button" (click)="marcados.set([])">Limpar</button>
        <span>{{ marcados().length }} de {{ opcoes().length }}</span>
      </div>
      <ul class="fop-lista">
        @for (opcao of visiveis(); track opcao.id) {
          <li>
            <label>
              <input type="checkbox" [checked]="marcados().includes(opcao.id)" (change)="alternar(opcao.id)" />
              <span>{{ opcao.texto }}</span>
            </label>
          </li>
        } @empty {
          <li class="fop-vazio">Nada encontrado.</li>
        }
      </ul>
    </div>
  `,
  styles: `
    .fop { display: flex; flex-direction: column; gap: 6px; }
    .fop-busca { height: 34px; padding: 0 10px; border: 1px solid var(--borda-forte); border-radius: 8px; background: var(--superficie-solida); color: var(--tinta); font: inherit; }
    .fop-acoes { display: flex; align-items: center; gap: 10px; padding: 2px 4px; font-size: 12px; color: var(--tinta-2); }
    .fop-acoes button { border: 0; background: transparent; color: var(--acao); font: inherit; font-weight: 500; cursor: pointer; padding: 0; }
    .fop-acoes span { margin-left: auto; }
    .fop-lista { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow-y: auto; }
    .fop-lista label { display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: 8px; cursor: pointer; transition: background .15s var(--curva); }
    .fop-lista label:hover { background: var(--hover); }
    .fop-lista input { width: 16px; height: 16px; margin: 0; accent-color: var(--acao); }
    .fop-vazio { padding: 10px 8px; color: var(--tinta-2); }
  `,
})
export class FiltroOpcoes {
  readonly opcoes = input.required<OpcaoFiltro[]>();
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
    .fpe-atalhos button { padding: 8px 10px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: background .15s var(--curva); }
    .fpe-atalhos button:hover { background: var(--hover); }
    .fpe-atalhos .fpe-ativo { background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .fpe-livre { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding-top: 10px; border-top: 1px solid var(--borda); }
    .fpe-livre .btn { grid-column: 1 / -1; }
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
