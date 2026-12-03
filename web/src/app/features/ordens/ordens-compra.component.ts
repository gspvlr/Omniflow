import { Carregando } from '../../shared/carregando';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { Location } from '@angular/common';
import { AvisosService } from '../../core/avisos';
import { Cabecalho } from '../../shared/cabecalho';
import { Exportacao, Exportar } from '../../shared/exportar';
import { BarraFiltros, contem, FiltroBusca, FiltroChip, FiltroOpcoes, FiltroPeriodo, noPeriodo, OpcaoFiltro, Periodo, resumoOpcoes } from '../../shared/filtros/filtros';
import { formatarMoeda, iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { ComprovanteOrdem } from './comprovante-ordem';
import {
  OrdemCompraDetalhe,
  OrdensService,
  TomSituacaoOrdem,
} from './ordens.service';

export type FiltroSituacaoOrdem = 'todas' | 'pendentes' | 'abertas' | 'recebidas' | 'canceladas';

const visoes: { id: FiltroSituacaoOrdem; rotulo: string; filtro: (o: OrdemCompraDetalhe) => boolean; destaque?: boolean }[] = [
  { id: 'pendentes', rotulo: 'Aguardando envio', filtro: o => o.tom === 'draft', destaque: true },
  { id: 'abertas', rotulo: 'Em andamento', filtro: o => !['received', 'cancelled'].includes(o.tom) },
  { id: 'recebidas', rotulo: 'Recebidas', filtro: o => o.tom === 'received' },
  { id: 'canceladas', rotulo: 'Canceladas', filtro: o => o.tom === 'cancelled' },
  { id: 'todas', rotulo: 'Todas', filtro: () => true },
];

const selos: Record<TomSituacaoOrdem, string> = {
  draft: 'selo-neutro',
  approval: 'selo-lavanda',
  sent: 'selo-ciano',
  answered: 'selo-sucesso',
  received: 'selo-sucesso',
  warning: 'selo-erro',
  cancelled: 'selo-neutro',
};

@Component({
  selector: 'of-ordens-compra',
  standalone: true,
  imports: [Carregando, Cabecalho, Abas, Paginacao, LinhasQueCabem, FiltroBusca, ComprovanteOrdem, Icone, Exportar, BarraFiltros, FiltroChip, FiltroOpcoes, FiltroPeriodo],
  templateUrl: './ordens-compra.component.html',
  styleUrl: './ordens-compra.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdensCompraComponent implements OnInit {
  private readonly ordensService = inject(OrdensService);
  private readonly avisos = inject(AvisosService);
  private readonly location = inject(Location);

  readonly id = input<string>();

  protected readonly formatarMoeda = formatarMoeda;
  protected readonly ordens = signal<OrdemCompraDetalhe[]>([]);
  protected readonly carregando = signal(true);
  protected readonly filtroAtivo = signal<FiltroSituacaoOrdem>('abertas');
  protected readonly busca = signal('');
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly idSelecionado = signal<number>(0);


  protected readonly resumo = resumoOpcoes;
  protected readonly iniciais = iniciais;
  protected readonly porFornecedor = signal<string[]>([]);
  protected readonly porFilial = signal<string[]>([]);
  protected readonly porSituacao = signal<string[]>([]);
  protected readonly porComprador = signal<string[]>([]);
  protected readonly periodo = signal<Periodo | null>(null);
  private readonly opcoesDe = (valor: (o: OrdemCompraDetalhe) => string) =>
    computed<OpcaoFiltro[]>(() => [...new Set(this.ordens().map(valor))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(v => ({ id: v, texto: v })));
  protected readonly opcoesFornecedor = this.opcoesDe(o => o.fornecedor);
  protected readonly opcoesFilial = this.opcoesDe(o => o.filial);
  protected readonly opcoesSituacao = this.opcoesDe(o => o.statusRotulo);
  protected readonly opcoesComprador = this.opcoesDe(o => o.comprador);
  protected readonly temFiltro = computed(() => !!this.busca().trim() || !!this.periodo()
    || this.porFornecedor().length + this.porFilial().length + this.porSituacao().length + this.porComprador().length > 0);

  private readonly base = computed(() => {
    const termo = this.busca().trim();
    const [f, fi, s, c] = [this.porFornecedor(), this.porFilial(), this.porSituacao(), this.porComprador()];
    return this.ordens().filter(o =>
      (!termo || [o.codigo, o.fornecedor, o.codigoSolicitacao, o.filial, o.titulo, o.comprador].some(t => contem(t, termo))) &&
      (!f.length || f.includes(o.fornecedor)) && (!fi.length || fi.includes(o.filial)) && (!s.length || s.includes(o.statusRotulo)) &&
      (!c.length || c.includes(o.comprador)) && noPeriodo(o.dataEmissao, this.periodo()));
  });

  protected limparFiltros(): void {
    this.busca.set('');
    this.porFornecedor.set([]);
    this.porFilial.set([]);
    this.porSituacao.set([]);
    this.porComprador.set([]);
    this.periodo.set(null);
    this.pagina.set(1);
  }

  protected readonly abas = computed<Aba[]>(() =>
    visoes.map(v => ({ id: v.id, rotulo: v.rotulo, destaque: v.destaque, quantidade: this.base().filter(v.filtro).length })));

  protected readonly ordensFiltradas = computed(() => {
    const visao = visoes.find(v => v.id === this.filtroAtivo()) ?? visoes[4];
    return this.base().filter(visao.filtro);
  });

  protected readonly paginaAtual = computed(() =>
    pagina(this.ordensFiltradas(), this.pagina(), tamanhoPagina(this.porPagina(), this.linhasAuto())));

  async ngOnInit(): Promise<void> {
    await this.recarregar();
    const aberta = this.ordens().find(o => o.id === Number(this.id()));
    if (aberta) this.selecionarOrdem(aberta);
  }

  protected async recarregar(): Promise<void> {
    let lista: OrdemCompraDetalhe[];
    try {
      lista = await this.ordensService.listar();
    } catch (erro) {
      this.carregando.set(false);
      this.avisos.erro(erro);
      return;
    }
    this.ordens.set(lista);
    this.carregando.set(false);
  }

  protected definirFiltro(filtro: string): void {
    this.filtroAtivo.set(filtro as FiltroSituacaoOrdem);
    this.pagina.set(1);
  }

  protected selecionarOrdem(ordem: OrdemCompraDetalhe): void {
    this.idSelecionado.set(ordem.id);
    this.location.replaceState(`/ordens/${ordem.id}`);
  }

  protected fecharDetalhe(): void {
    this.idSelecionado.set(0);
    this.location.replaceState('/ordens');
  }


  protected totalDe(ordem: OrdemCompraDetalhe): number {
    return Math.max(0, ordem.subtotal + ordem.frete - ordem.desconto);
  }

  protected seloDe(tom: TomSituacaoOrdem): string {
    return `selo ${selos[tom]}`;
  }

  protected readonly dadosExportacao = (): Exportacao => ({
    nome: `ordens-de-compra-${this.filtroAtivo()}`,
    titulo: `Ordens de compra · ${visoes.find(v => v.id === this.filtroAtivo())?.rotulo ?? ''}`,
    cabecalhos: ['Número', 'Emissão', 'Título', 'Fornecedor', 'Solicitação', 'Filial', 'Comprador', 'Total (R$)', 'Situação'],
    linhas: this.ordensFiltradas().map(o => [o.codigo, o.dataCurta, o.titulo, o.fornecedor, o.codigoSolicitacao, o.filial, o.comprador, this.totalDe(o), o.statusRotulo]),
  });
}
