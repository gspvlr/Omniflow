import { Component, computed, input, model, output, signal } from '@angular/core';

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
  template: `
    <span class="fch" [class.fch-ativo]="!!resumo()" [class.fch-aberto]="aberto()">
      <button type="button" class="fch-botao" [attr.aria-expanded]="aberto()" (click)="aberto.set(!aberto())">
        <span class="fch-rotulo" [class.sr-only]="!!resumo()">{{ rotulo() }}</span>
        @if (resumo()) { <strong class="fch-valor">{{ resumo() }}</strong> }
        <span class="fch-seta" aria-hidden="true">▾</span>
      </button>
      @if (resumo()) {
        <button type="button" class="fch-limpar" [attr.aria-label]="'Limpar filtro ' + rotulo()" (click)="limpar.emit()">×</button>
      }
      @if (aberto()) {
        <span class="fch-fora" (click)="aberto.set(false)" aria-hidden="true"></span>
        <div class="fch-pop surgir" role="dialog" [attr.aria-label]="rotulo()" (keydown.escape)="aberto.set(false)">
          <ng-content />
        </div>
      }
    </span>
  `,
  styles: `
    .fch { position: relative; display: inline-flex; align-items: center; height: 38px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--superficie-solida); transition: border-color .2s var(--curva), background .2s var(--curva), box-shadow .2s var(--curva); }
    .fch:hover { border-color: var(--tinta-2); }
    .fch-aberto { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .fch-ativo { border-color: var(--acao); background: var(--ciano-fundo); }
    .fch-botao { display: inline-flex; align-items: center; gap: 6px; height: 100%; padding: 0 10px 0 12px; border: 0; background: transparent; color: var(--tinta); font: inherit; cursor: pointer; max-width: 220px; }
    .fch-ativo .fch-botao { color: var(--acao); }
    .fch-valor { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .fch-seta { font-size: 11px; color: var(--tinta-2); }
    .fch-limpar { height: 100%; padding: 0 10px 0 2px; border: 0; background: transparent; color: var(--acao); font-size: 16px; cursor: pointer; }
    .fch-fora { position: fixed; inset: 0; z-index: 40; }
    .fch-pop { position: absolute; z-index: 41; top: calc(100% + 6px); left: 0; width: 300px; max-width: calc(100vw - 32px); padding: 8px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-solida); box-shadow: var(--sombra); }
    @media (max-width: 700px) { .fch-pop { position: fixed; left: 16px; right: 16px; top: auto; width: auto; } }
  `,
})
export class FiltroChip {
  readonly rotulo = input.required<string>();
  readonly resumo = input<string | null>(null);
  readonly limpar = output<void>();
  readonly aberto = signal(false);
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
  template: `
    <div class="fpe">
      <div class="fpe-atalhos">
        @for (atalho of atalhos; track atalho.rotulo) {
          <button type="button" [class.fpe-ativo]="periodo()?.rotulo === atalho.rotulo" (click)="periodo.set(atalho)">{{ atalho.rotulo }}</button>
        }
      </div>
      <div class="fpe-livre">
        <label class="campo"><span>De</span><input type="date" [value]="de()" (input)="de.set($any($event.target).value)" /></label>
        <label class="campo"><span>Até</span><input type="date" [value]="ate()" (input)="ate.set($any($event.target).value)" /></label>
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
