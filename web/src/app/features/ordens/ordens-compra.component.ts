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
import { FiltroColuna, Ordem } from '../../shared/filtros/filtro-coluna';
import { contem, FiltroBusca, OpcaoFiltro } from '../../shared/filtros/filtros';
import { formatarMoeda } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Aba, Abas, LinhasQueCabem, pagina, Paginacao, tamanhoPagina } from '../../shared/lista';
import { ComprovanteOrdem } from './comprovante-ordem';
import {
  OrdemCompraDetalhe,
  OrdensService,
  TomSituacaoOrdem,
} from './ordens.service';

export type FiltroSituacaoOrdem = 'todas' | 'pendentes' | 'enviadas' | 'respondidas';

const visoes: { id: FiltroSituacaoOrdem; rotulo: string; filtro: (o: OrdemCompraDetalhe) => boolean; destaque?: boolean }[] = [
  { id: 'pendentes', rotulo: 'Aguardando envio', filtro: o => o.tom === 'draft', destaque: true },
  { id: 'enviadas', rotulo: 'Enviadas', filtro: o => o.statusRotulo === 'Enviada' },
  { id: 'respondidas', rotulo: 'Respondidas', filtro: o => o.statusRotulo === 'Respondida' },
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
  imports: [Carregando, Cabecalho, Abas, Paginacao, LinhasQueCabem, FiltroBusca, ComprovanteOrdem, Icone, Exportar, FiltroColuna],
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
  protected readonly filtroAtivo = signal<FiltroSituacaoOrdem>('todas');
  protected readonly busca = signal('');
  protected readonly pagina = signal(1);
  protected readonly porPagina = signal(0);
  protected readonly linhasAuto = signal(0);
  protected readonly idSelecionado = signal<number>(0);


  protected readonly porFornecedor = signal<string[]>([]);
  protected readonly porFilial = signal<string[]>([]);
  protected readonly porSituacao = signal<string[]>([]);
  protected readonly ordem = signal<Ordem>(null);
  private readonly opcoesDe = (valor: (o: OrdemCompraDetalhe) => string) =>
    computed<OpcaoFiltro[]>(() => [...new Set(this.ordens().map(valor))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(v => ({ id: v, texto: v })));
  protected readonly opcoesFornecedor = this.opcoesDe(o => o.fornecedor);
  protected readonly opcoesFilial = this.opcoesDe(o => o.filial);
  protected readonly opcoesSituacao = this.opcoesDe(o => o.statusRotulo);
  protected readonly temFiltroColuna = computed(() => this.porFornecedor().length + this.porFilial().length + this.porSituacao().length > 0);

  private readonly base = computed(() => {
    const termo = this.busca().trim();
    const [f, fi, s] = [this.porFornecedor(), this.porFilial(), this.porSituacao()];
    const lista = this.ordens().filter(o =>
      (!termo || contem(o.codigo, termo) || contem(o.fornecedor, termo) || contem(o.codigoSolicitacao, termo) || contem(o.filial, termo)) &&
      (!f.length || f.includes(o.fornecedor)) && (!fi.length || fi.includes(o.filial)) && (!s.length || s.includes(o.statusRotulo)));
    const ordem = this.ordem();
    if (!ordem) return lista;
    const chave: Record<string, (o: OrdemCompraDetalhe) => string | number> = {
      numero: o => o.id, fornecedor: o => o.fornecedor, filial: o => o.filial, total: o => this.totalDe(o), situacao: o => o.statusRotulo,
    };
    const valor = chave[ordem.coluna];
    const sinal = ordem.direcao === 'asc' ? 1 : -1;
    return [...lista].sort((a, b) => {
      const [x, y] = [valor(a), valor(b)];
      return sinal * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR'));
    });
  });

  protected limparColunas(): void {
    this.porFornecedor.set([]);
    this.porFilial.set([]);
    this.porSituacao.set([]);
    this.ordem.set(null);
  }

  protected readonly abas = computed<Aba[]>(() =>
    visoes.map(v => ({ id: v.id, rotulo: v.rotulo, destaque: v.destaque, quantidade: this.base().filter(v.filtro).length })));

  protected readonly ordensFiltradas = computed(() => {
    const visao = visoes.find(v => v.id === this.filtroAtivo()) ?? visoes[3];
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
    cabecalhos: ['Número', 'Emissão', 'Fornecedor', 'Solicitação', 'Filial', 'Total (R$)', 'Situação'],
    linhas: this.ordensFiltradas().map(o => [o.codigo, o.dataCurta, o.fornecedor, o.codigoSolicitacao, o.filial, this.totalDe(o), o.statusRotulo]),
  });
}
