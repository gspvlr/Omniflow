import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AvisosService } from '../../core/avisos';
import { Cabecalho } from '../../shared/cabecalho';
import { CampoData } from '../../shared/campo-data';
import { Dialogo } from '../../shared/dialogo';
import { contem, FiltroBusca } from '../../shared/filtros/filtros';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { CotacaoFilaItem, CotacaoService, TomPrioridade } from './cotacao.service';
import { CotarSolicitacao } from './cotar-solicitacao';

export type FiltroFila = 'fila' | 'cotando' | 'emitir';

const situacoesDaAba: Record<FiltroFila, string> = { fila: 'C', cotando: 'Q', emitir: 'A' };

const SELO_PRIORIDADE: Record<TomPrioridade, string> = {
  urgent: 'selo selo-erro',
  high: 'selo selo-atencao',
  normal: 'selo selo-neutro',
  low: 'selo selo-neutro',
};

@Component({
  selector: 'of-fila-cotacao',
  standalone: true,
  imports: [Cabecalho, Abas, FiltroBusca, Icone, LinhasQueCabem, Paginacao, CotarSolicitacao, Dialogo, CampoData, FormsModule],
  templateUrl: './fila-cotacao.component.html',
  styleUrl: './fila-cotacao.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilaCotacaoComponent implements OnInit {
  private readonly cotacaoService = inject(CotacaoService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  protected readonly cotacoes = signal<CotacaoFilaItem[]>([]);
  protected readonly filtroAtivo = signal<FiltroFila | null>(null);
  protected readonly cotando = signal(0);
  protected readonly emitindo = signal<CotacaoFilaItem | null>(null);
  protected readonly previsao = signal('');
  protected readonly observacao = signal('');
  protected readonly ocupado = signal(false);
  protected readonly busca = signal('');
  protected readonly carregando = signal<boolean>(false);
  protected readonly assumindoId = signal<string | null>(null);
  protected readonly cotacaoSelecionada = signal<CotacaoFilaItem | null>(null);

  private readonly contagem = (aba: FiltroFila) => this.cotacoes().filter(i => i.situacao === situacoesDaAba[aba]).length;

  protected readonly abaAtual = computed<FiltroFila>(() =>
    this.filtroAtivo() ?? (this.contagem('cotando') ? 'cotando' : this.contagem('fila') ? 'fila' : this.contagem('emitir') ? 'emitir' : 'fila'));

  protected readonly abas = computed<Aba[]>(() => [
    { id: 'fila', rotulo: 'Na fila', quantidade: this.contagem('fila') },
    { id: 'cotando', rotulo: 'Cotando', quantidade: this.contagem('cotando') },
    { id: 'emitir', rotulo: 'Emitir OC', quantidade: this.contagem('emitir'), destaque: true },
  ]);

  protected readonly cotacoesFiltradas = computed(() => {
    const busca = this.busca().trim();
    const situacao = situacoesDaAba[this.abaAtual()];
    return this.cotacoes().filter(item =>
      item.situacao === situacao &&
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
      const [fila, aprovadas] = await Promise.all([this.cotacaoService.listarFila(), this.cotacaoService.listarAprovadas()]);
      this.cotacoes.set([...fila, ...aprovadas]);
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
      this.cotacoes.update(lista => lista.map(atual => (atual.id === item.id ? { ...atual, situacao: 'Q', assumed: true } : atual)));
      this.filtroAtivo.set('cotando');
      this.cotando.set(item.solicitacaoId);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.assumindoId.set(null);
    }
  }

  protected agir(item: CotacaoFilaItem): void {
    if (item.situacao === 'C') this.assumirCotacao(item);
    else if (item.situacao === 'Q') this.cotando.set(item.solicitacaoId);
    else this.abrirEmissao(item);
  }

  protected abrirEmissao(item: CotacaoFilaItem): void {
    this.previsao.set('');
    this.observacao.set('');
    this.emitindo.set(item);
  }

  protected async emitir(): Promise<void> {
    const item = this.emitindo();
    if (!item || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const oc = await this.cotacaoService.emitirOc(item.solicitacaoId, this.previsao() || null, this.observacao().trim() || null);
      this.emitindo.set(null);
      this.avisos.sucesso(`OC emitida para ${item.id}`);
      await this.router.navigateByUrl(`/ordens/${oc.id}`);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected rotuloAcao(item: CotacaoFilaItem): string {
    if (item.situacao === 'C') return this.assumindoId() === item.id ? 'Assumindo…' : 'Assumir';
    return item.situacao === 'Q' ? 'Cotar' : 'Emitir OC';
  }

  protected seloPrioridade(tone: TomPrioridade): string {
    return SELO_PRIORIDADE[tone];
  }
}
