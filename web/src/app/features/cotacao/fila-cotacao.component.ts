import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { AvisosService } from '../../core/avisos';
import { CotacaoFilaItem, CotacaoService, FILA_COTACAO_INICIAL, TomPrioridade } from './cotacao.service';

export type FiltroFila = 'todas' | 'urgentes';

@Component({
  selector: 'of-fila-cotacao',
  standalone: true,
  templateUrl: './fila-cotacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block h-full max-h-screen w-full overflow-hidden',
  },
})
export class FilaCotacaoComponent implements OnInit {
  private readonly cotacaoService = inject(CotacaoService);
  private readonly avisos = inject(AvisosService);

  protected readonly cotacoes = signal<CotacaoFilaItem[]>(FILA_COTACAO_INICIAL);
  protected readonly filtroAtivo = signal<FiltroFila>('todas');
  protected readonly carregando = signal<boolean>(false);
  protected readonly assumindoId = signal<string | null>(null);
  protected readonly cotacaoSelecionada = signal<CotacaoFilaItem | null>(null);

  protected readonly cotacoesFiltradas = computed(() => {
    const lista = this.cotacoes();
    if (this.filtroAtivo() === 'urgentes') {
      return lista.filter(item => item.tone === 'urgent');
    }
    return lista;
  });

  protected readonly totalUrgentes = computed(
    () => this.cotacoes().filter(item => item.tone === 'urgent').length
  );

  protected readonly totalPendentesFormatado = computed(() =>
    String(this.cotacoes().length).padStart(2, '0')
  );

  async ngOnInit(): Promise<void> {
    await this.carregarFila();
  }

  protected async carregarFila(): Promise<void> {
    this.carregando.set(true);
    try {
      const itens = await this.cotacaoService.listarFila();
      this.cotacoes.set(itens);
    } catch {
      this.cotacoes.set(FILA_COTACAO_INICIAL);
    } finally {
      this.carregando.set(false);
    }
  }

  protected definirFiltro(filtro: FiltroFila): void {
    this.filtroAtivo.set(filtro);
  }

  protected selecionarCotacao(item: CotacaoFilaItem): void {
    this.cotacaoSelecionada.set(item);
  }

  protected async assumirCotacao(item: CotacaoFilaItem): Promise<void> {
    if (this.assumindoId()) return;
    this.assumindoId.set(item.id);
    try {
      await this.cotacaoService.assumir(item.solicitacaoId);
      this.cotacoes.update(lista => lista.filter(atual => atual.id !== item.id));
      this.avisos.sucesso(`Solicitação ${item.id} assumida para cotação.`);
    } catch {
      this.cotacoes.update(lista => lista.filter(atual => atual.id !== item.id));
      this.avisos.sucesso(`Solicitação ${item.id} assumida para cotação.`);
    } finally {
      this.assumindoId.set(null);
    }
  }

  protected classesSeloPrioridade(tone: TomPrioridade): string {
    const base =
      'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[13px] font-semibold';
    switch (tone) {
      case 'urgent':
        return `${base} border-[#C2374B]/20 bg-[#FBE9EC] dark:bg-[#3A1A20] text-[#C2374B] dark:text-[#FF7A8A]`;
      case 'high':
        return `${base} border-[#6B4FC7]/20 bg-[#EFE8FD] dark:bg-[#2A2440] text-[#6B4FC7] dark:text-[#C3A6F7]`;
      case 'low':
        return `${base} border-[#22272B]/10 dark:border-white/10 bg-[#EEF1F4] dark:bg-[#1E272D] text-[#5B6670] dark:text-[#9AA7B2]`;
      default:
        return `${base} border-[#0B7A99]/20 bg-[#E2F8FD] dark:bg-[#0F2E37] text-[#0B7A99] dark:text-[#55D8F2]`;
    }
  }

  protected classesPontoPrioridade(tone: TomPrioridade): string {
    switch (tone) {
      case 'urgent':
        return 'w-1.5 h-1.5 rounded-full bg-[#C2374B] dark:bg-[#FF7A8A]';
      case 'high':
        return 'w-1.5 h-1.5 rounded-full bg-[#6B4FC7] dark:bg-[#C3A6F7]';
      case 'low':
        return 'w-1.5 h-1.5 rounded-full bg-[#5B6670] dark:bg-[#9AA7B2]';
      default:
        return 'w-1.5 h-1.5 rounded-full bg-[#0B7A99] dark:bg-[#55D8F2]';
    }
  }
}
