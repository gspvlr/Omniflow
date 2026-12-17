import { Component, computed, input } from '@angular/core';
import { DatePipe } from '@angular/common';

export interface EventoTempo {
  dataHora: string;
  titulo: string;
  usuario: string | null;
  detalhe?: string | null;
}

@Component({
  selector: 'of-linha-tempo',
  imports: [DatePipe],
  template: `
    @for (g of grupos(); track g.rotulo) {
      <div class="lnt-dia"><span>{{ g.rotulo }}</span></div>
      <ol class="lnt-tempo">
        @for (e of g.itens; track $index) {
          <li>
            <span class="lnt-ponto" aria-hidden="true"></span>
            <span class="lnt-corpo">
              <b>{{ e.titulo }}</b>
              <span>{{ e.usuario || 'Sistema' }}</span>
              @if (e.detalhe) { <span class="lnt-detalhe">{{ e.detalhe }}</span> }
            </span>
            <time class="num" [attr.datetime]="e.dataHora">{{ e.dataHora | date: 'HH:mm' }}</time>
          </li>
        }
      </ol>
    } @empty {
      <p class="lnt-vazio">Sem movimentações ainda.</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 14px; }
    .lnt-dia { display: flex; align-items: center; gap: 10px; color: var(--tinta-2); font-size: 13px; font-weight: 600; }
    .lnt-dia::before, .lnt-dia::after { content: ''; flex: 1; height: 1px; background: var(--borda); }
    .lnt-dia span { padding: 2px 10px; border: 1px solid var(--borda); border-radius: 999px; }
    .lnt-tempo { position: relative; list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
    .lnt-tempo::before { content: ''; position: absolute; left: 7px; top: 4px; bottom: 4px; width: 2px; background: var(--borda); }
    .lnt-tempo li { position: relative; display: flex; gap: 12px; }
    .lnt-ponto { width: 16px; height: 16px; flex: none; margin-top: 2px; border-radius: 50%; border: 2px solid var(--acao); background: var(--superficie-elevada); }
    .lnt-corpo { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; }
    .lnt-corpo span { font-size: 13.5px; color: var(--tinta-2); }
    .lnt-corpo .lnt-detalhe { margin-top: 4px; padding: 8px 10px; border-radius: 8px; background: var(--neutro-fundo); color: var(--tinta); font-size: 14.5px; overflow-wrap: anywhere; }
    .lnt-tempo time { flex: none; font-size: 13px; color: var(--tinta-2); }
    .lnt-vazio { margin: 0; padding: 24px 8px; text-align: center; color: var(--tinta-2); }
  `,
})
export class LinhaTempo {
  readonly itens = input<EventoTempo[]>([]);

  protected readonly grupos = computed(() => {
    const hoje = new Date().toLocaleDateString('sv-SE');
    const ontem = new Date(Date.now() - 86400000).toLocaleDateString('sv-SE');
    const mapa = new Map<string, EventoTempo[]>();
    for (const e of [...this.itens()].reverse()) {
      const chave = new Date(e.dataHora).toLocaleDateString('sv-SE');
      mapa.set(chave, [...(mapa.get(chave) ?? []), e]);
    }
    return [...mapa.entries()].map(([chave, itens]) => ({
      rotulo: chave === hoje ? 'Hoje' : chave === ontem ? 'Ontem' : new Date(chave + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }),
      itens,
    }));
  });
}
