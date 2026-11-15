import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { AvisosService } from '../../core/avisos';
import { Cabecalho } from '../../shared/cabecalho';
import { contem, FiltroBusca } from '../../shared/filtros/filtros';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { CotacaoFilaItem, CotacaoService, TomPrioridade } from './cotacao.service';

export type FiltroFila = 'todas' | 'urgentes';

const SELO_PRIORIDADE: Record<TomPrioridade, string> = {
  urgent: 'selo selo-erro',
  high: 'selo selo-atencao',
  normal: 'selo selo-neutro',
  low: 'selo selo-neutro',
};

@Component({
  selector: 'of-fila-cotacao',
  standalone: true,
  imports: [Cabecalho, Abas, FiltroBusca, Icone, LinhasQueCabem, Paginacao],
  templateUrl: './fila-cotacao.component.html',
  styleUrl: './fila-cotacao.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilaCotacaoComponent implements OnInit {
  private readonly cotacaoService = inject(CotacaoService);
  private readonly avisos = inject(AvisosService);

  protected readonly cotacoes = signal<CotacaoFilaItem[]>([]);
  protected readonly filtroAtivo = signal<FiltroFila>('todas');
  protected readonly busca = signal('');
  protected readonly carregando = signal<boolean>(false);
  protected readonly assumindoId = signal<string | null>(null);
  protected readonly cotacaoSelecionada = signal<CotacaoFilaItem | null>(null);

  protected readonly totalUrgentes = computed(
    () => this.cotacoes().filter(item => item.tone === 'urgent').length
  );

  protected readonly abas = computed<Aba[]>(() => [
    { id: 'todas', rotulo: 'Todas', quantidade: this.cotacoes().length },
    { id: 'urgentes', rotulo: 'Urgentes', quantidade: this.totalUrgentes(), destaque: true },
  ]);

  protected readonly cotacoesFiltradas = computed(() => {
    const busca = this.busca().trim();
    const urgentes = this.filtroAtivo() === 'urgentes';
    return this.cotacoes().filter(item =>
      (!urgentes || item.tone === 'urgent') &&
      (!busca || [item.id, item.title, item.summary, item.department].some(t => contem(t, busca))));
  });

  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly paginaAtual = computed(() =>
    pagina(this.cotacoesFiltradas(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));

  async ngOnInit(): Promise<void> {
    await this.carregarFila();
  }

  protected async carregarFila(): Promise<void> {
    this.carregando.set(true);
    try {
      const itens = await this.cotacaoService.listarFila();
      this.cotacoes.set(itens);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected definirFiltro(filtro: string): void {
    this.filtroAtivo.set(filtro as FiltroFila);
    this.pagina.set(1);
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
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.assumindoId.set(null);
    }
  }

  protected seloPrioridade(tone: TomPrioridade): string {
    return SELO_PRIORIDADE[tone];
  }
}
