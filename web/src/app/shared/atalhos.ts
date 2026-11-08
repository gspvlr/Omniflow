import { Component, computed, inject, input, output, signal } from '@angular/core';
import { AuthService } from '../core/auth';
import { FavoritosService, LIMITE_FAVORITOS } from '../core/favoritos';
import { Dialogo } from './dialogo';
import { contem } from './filtros/filtros';
import { Icone, iconeModulo } from './icone';

@Component({
  selector: 'of-atalhos',
  imports: [Dialogo, Icone],
  template: `
    <of-dialogo titulo="Atalhos da tela inicial" subtitulo="Clique numa tela para fixar ou tirar. A ordem segue a do menu."
      [selo]="fixados() + ' de ' + limite + ' fixados'" [medio]="true" [aberto]="aberto()" (fechado)="fechado.emit()">
      <label class="ata-busca">
        <span class="sr-only">Buscar tela</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input type="search" placeholder="Buscar tela" [value]="busca()" (input)="busca.set($any($event.target).value)" />
      </label>
      @for (grupo of grupos(); track grupo.grupo) {
        <h3 class="ata-grupo">{{ grupo.grupo }}</h3>
        <div class="ata-grade">
          @for (m of grupo.itens; track m.idModulo) {
            @let fixo = favoritos.ids().has(m.idModulo);
            <button type="button" class="ata-tela" [class.ata-fixa]="fixo" [attr.aria-pressed]="fixo" [disabled]="!fixo && cheio()"
              [attr.data-dica]="!fixo && cheio() ? 'Limite atingido\nTire um atalho para fixar este' : null" (click)="alternar(m.idModulo)">
              <span class="ata-icone"><of-icone [nome]="icone(m.icone)" /></span>
              <span class="ata-nome">{{ m.modulo }}</span>
              <span class="ata-marca" aria-hidden="true"><of-icone [nome]="fixo ? 'check' : 'pino'" /></span>
            </button>
          }
        </div>
      } @empty {
        <p class="ata-vazio">Nenhuma tela com “{{ busca() }}”.</p>
      }
      <ng-container rodape>
        <button type="button" class="btn btn-primario" (click)="fechado.emit()"><of-icone nome="check" /> Concluir</button>
      </ng-container>
    </of-dialogo>
  `,
  styles: `
    .ata-busca { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; margin-bottom: 4px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--campo-fundo); }
    .ata-busca:focus-within { border-color: var(--acao); background: var(--superficie-solida); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .ata-busca svg { width: 16px; height: 16px; flex: none; fill: none; stroke: var(--tinta-2); stroke-width: 2; stroke-linecap: round; }
    .ata-busca input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--tinta); font: inherit; }
    .ata-grupo { margin: 16px 2px 8px; font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .ata-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
    .ata-tela { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 10px 12px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-solida); color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: border-color .15s var(--curva), background .15s var(--curva), box-shadow .15s var(--curva); }
    .ata-tela:hover:not(:disabled) { border-color: var(--borda-forte); box-shadow: 0 4px 12px -8px rgba(0, 0, 0, .3); }
    .ata-tela:disabled { opacity: .5; cursor: not-allowed; }
    .ata-icone { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: 9px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 17px; transition: background .15s var(--curva), color .15s var(--curva); }
    .ata-nome { flex: 1; min-width: 0; font-weight: 600; font-size: 13.5px; }
    .ata-marca { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border-radius: 50%; color: var(--tinta-2); font-size: 14px; transition: background .15s var(--curva), color .15s var(--curva); }
    .ata-fixa { border-color: color-mix(in srgb, var(--acao) 45%, var(--borda)); background: var(--ciano-fundo); }
    .ata-fixa .ata-icone { background: var(--primario); color: var(--primario-texto); }
    .ata-fixa .ata-marca { background: var(--primario); color: var(--primario-texto); }
    .ata-vazio { padding: 24px 8px; text-align: center; color: var(--tinta-2); }
  `,
})
export class Atalhos {
  private readonly auth = inject(AuthService);
  protected readonly favoritos = inject(FavoritosService);
  readonly aberto = input(false);
  readonly fechado = output<void>();
  protected readonly limite = LIMITE_FAVORITOS;
  protected readonly busca = signal('');
  protected readonly icone = iconeModulo;
  protected readonly fixados = computed(() => this.favoritos.ids().size);
  protected readonly cheio = computed(() => this.fixados() >= LIMITE_FAVORITOS);
  protected readonly grupos = computed(() => {
    const vistos = new Set<number>();
    return this.auth.menu()
      .map(g => ({ grupo: g.grupo, itens: g.itens.filter(m => !vistos.has(m.idModulo) && vistos.add(m.idModulo) && (contem(m.modulo, this.busca()) || contem(g.grupo, this.busca()))) }))
      .filter(g => g.itens.length > 0);
  });

  constructor() {
    this.favoritos.carregar().catch(() => {});
  }

  protected alternar(id: number): void {
    this.favoritos.alternar(id);
  }
}
