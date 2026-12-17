import { Component, computed, effect, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth';
import { InsigniasService } from '../core/insignias';
import { contem } from '../shared/filtros/filtros';
import { Icone, iconeModulo, NomeIcone } from '../shared/icone';

@Component({
  selector: 'of-busca-tela',
  imports: [Icone],
  template: `
    <dialog #dialogo class="bst" aria-label="Buscar tela" (close)="fechado.emit()" (click)="$event.target === dialogo && dialogo.close()">
      <label class="bst-campo">
        <of-icone nome="lupa" />
        <input #campo type="search" placeholder="Buscar tela" aria-label="Buscar tela" [value]="busca()" (input)="busca.set($any($event.target).value); ativa.set(0)"
          (keydown.arrowdown)="$event.preventDefault(); mover(1)" (keydown.arrowup)="$event.preventDefault(); mover(-1)" (keydown.enter)="ir(encontradas()[ativa()])" (keydown.escape)="$event.preventDefault(); dialogo.close()" />
        <kbd>Esc</kbd>
        <button type="button" class="bst-fechar" aria-label="Fechar busca" (click)="dialogo.close()"><of-icone nome="x" /></button>
      </label>
      <div class="bst-lista" role="listbox" aria-label="Telas">
        @for (t of encontradas(); track t.url; let i = $index) {
          <button type="button" role="option" class="bst-item" [class.bst-ativa]="i === ativa()" [attr.aria-selected]="i === ativa()" (mouseenter)="ativa.set(i)" (click)="ir(t)">
            <span class="bst-icone"><of-icone [nome]="t.icone" /></span>
            <span class="bst-texto"><b>{{ t.rotulo }}</b><small>{{ t.grupo }}</small></span>
            <of-icone class="bst-seta" nome="direita" />
          </button>
        } @empty {
          <p class="bst-vazio">Nenhuma tela com "{{ busca() }}".</p>
        }
      </div>
    </dialog>
  `,
  styles: `
    .bst { width: min(560px, calc(100vw / var(--zoom, 1) - 24px)); max-width: none; margin: min(12vh, 80px) auto auto; padding: 8px; border: 1px solid var(--borda-forte); border-radius: 16px; background: var(--superficie-elevada); color: var(--tinta); box-shadow: var(--sombra-elevada); }
    .bst[open] { display: flex; flex-direction: column; gap: 6px; animation: bst-entrar var(--dur-transicao) var(--curva) var(--atraso) backwards; }
    .bst::backdrop { background: rgba(14, 20, 24, .36); }
    .bst[open]::backdrop { animation: bst-fundo var(--dur-transicao) var(--curva) backwards; }
    .bst-campo { display: flex; align-items: center; gap: 10px; min-height: 46px; padding: 0 10px; border-bottom: 1px solid var(--borda); color: var(--tinta-2); font-size: 16px; }
    .bst-campo input { flex: 1; min-width: 0; border: 0; background: none; color: var(--tinta); font: inherit; font-size: 16px; outline: none; }
    .bst-campo kbd { padding: 2px 6px; border: 1px solid var(--borda-forte); border-radius: 6px; font: 600 11px var(--fonte); color: var(--tinta-2); }
    .bst-fechar { display: none; width: 34px; height: 34px; flex: none; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font-size: 16px; cursor: pointer; }
    .bst-lista { max-height: min(50vh, calc(var(--vvh, 100dvh) - 110px)); overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 2px; scrollbar-width: thin; }
    .bst-item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 10px; border: 0; border-radius: 10px; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: background var(--dur-micro) var(--curva); }
    .bst-ativa { background: var(--hover); }
    .bst-icone { width: 32px; height: 32px; flex: none; display: grid; place-items: center; border-radius: 9px; background: var(--ciano-fundo); color: var(--acao); font-size: 15px; }
    .bst-texto { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .bst-texto b { font-weight: 500; }
    .bst-texto small { font-size: 12px; color: var(--tinta-2); }
    .bst-seta { color: var(--tinta-2); font-size: 14px; opacity: 0; transition: opacity var(--dur-micro) var(--curva); }
    .bst-ativa .bst-seta { opacity: 1; }
    .bst-vazio { padding: 16px 10px; font-size: 13.5px; color: var(--tinta-2); }
    @keyframes bst-entrar { from { opacity: 0; transform: translateY(-8px) scale(.985); } to { opacity: 1; transform: none; } }
    @keyframes bst-fundo { from { opacity: 0; } to { opacity: 1; } }
    @media (max-width: 600px), (pointer: coarse) {
      .bst { margin: max(12px, env(safe-area-inset-top)) auto auto; }
      .bst-campo kbd { display: none; }
      .bst-fechar { display: grid; }
    }
    @media (prefers-reduced-motion: reduce) { .bst[open], .bst[open]::backdrop { animation: none; } }
  `,
})
export class BuscaTela {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly insignias = inject(InsigniasService);
  readonly aberto = input(false);
  readonly fechado = output<void>();
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  protected readonly busca = signal('');
  protected readonly ativa = signal(0);
  private readonly telas = computed<{ url: string; rotulo: string; grupo: string; icone: NomeIcone }[]>(() => [
    { url: '/', rotulo: 'Acompanhamento', grupo: 'Geral', icone: 'casa' },
    ...this.auth.menu().flatMap(g => g.itens.map(i => ({ url: i.url, rotulo: i.modulo, grupo: g.grupo, icone: iconeModulo(i.icone) }))),
  ]);
  protected readonly encontradas = computed(() => this.telas().filter(t => contem(`${t.rotulo} ${t.grupo}`, this.busca())));

  constructor() {
    effect(() => {
      const dialogo = this.dialogo().nativeElement;
      if (this.aberto() && !dialogo.open) {
        this.busca.set('');
        this.ativa.set(0);
        dialogo.showModal();
        this.campo().nativeElement.focus();
      }
      if (!this.aberto() && dialogo.open) dialogo.close();
    });
  }

  protected mover(passo: number): void {
    const n = this.encontradas().length;
    if (!n) return;
    this.ativa.set((this.ativa() + passo + n) % n);
    this.dialogo().nativeElement.querySelectorAll('.bst-item')[this.ativa()]?.scrollIntoView({ block: 'nearest' });
  }

  protected ir(tela: { url: string } | undefined): void {
    if (!tela) return;
    this.router.navigateByUrl(tela.url);
    this.insignias.uso('BUSCA', tela.url);
    this.dialogo().nativeElement.close();
  }
}
