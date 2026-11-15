import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { AvisosService } from '../../core/avisos';
import {
  OrdemCompraDetalhe,
  OrdensService,
  StatusRespostaItem,
  TomSituacaoOrdem,
} from './ordens.service';

export type FiltroSituacaoOrdem = 'Todas' | 'Pendentes' | 'Enviada' | 'Respondida';

@Component({
  selector: 'of-ordens-compra',
  standalone: true,
  templateUrl: './ordens-compra.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block h-full max-h-screen w-full overflow-hidden',
  },
})
export class OrdensCompraComponent implements OnInit {
  private readonly ordensService = inject(OrdensService);
  private readonly router = inject(Router);
  private readonly avisos = inject(AvisosService);
  private readonly formatadorMoeda = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
  private temporizadorIlha: ReturnType<typeof setTimeout> | null = null;

  protected readonly filtros: FiltroSituacaoOrdem[] = [
    'Todas',
    'Pendentes',
    'Enviada',
    'Respondida',
  ];

  protected readonly ordens = signal<OrdemCompraDetalhe[]>([]);
  protected readonly filtroAtivo = signal<FiltroSituacaoOrdem>('Todas');
  protected readonly idSelecionado = signal<number>(0);
  protected readonly enviando = signal<boolean>(false);
  protected readonly salvando = signal<boolean>(false);
  protected readonly mensagemIlha = signal<string>('');

  protected readonly contatoEdicao = signal<string>('');
  protected readonly condicaoPagamentoEdicao = signal<string>('');
  protected readonly freteEdicao = signal<number>(0);
  protected readonly descontoEdicao = signal<number>(0);
  protected readonly previsaoEntregaEdicao = signal<string>('');

  protected readonly ordensFiltradas = computed(() => {
    const lista = this.ordens();
    const filtro = this.filtroAtivo();
    if (filtro === 'Todas') return lista;
    if (filtro === 'Pendentes') return lista.filter(o => o.tom === 'draft');
    return lista.filter(o => o.statusRotulo === filtro);
  });

  protected readonly ordemSelecionada = computed<OrdemCompraDetalhe | undefined>(() => {
    const lista = this.ordens();
    return lista.find(o => o.id === this.idSelecionado()) ?? lista[0];
  });

  protected readonly totalAguardandoEnvio = computed(
    () => this.ordens().filter(o => o.tom === 'draft').length
  );

  protected readonly totalOrdensFormatado = computed(() =>
    String(this.ordens().length).padStart(2, '0')
  );

  protected readonly totalUnidadesPedido = computed(() =>
    (this.ordemSelecionada()?.itens ?? []).reduce((soma, item) => soma + item.quantidade, 0)
  );

  protected readonly totalCalculado = computed(() => {
    const ordem = this.ordemSelecionada();
    if (!ordem) return 0;
    const total = ordem.subtotal + (Number(this.freteEdicao()) || 0) - (Number(this.descontoEdicao()) || 0);
    return Math.max(0, total);
  });

  async ngOnInit(): Promise<void> {
    let lista: OrdemCompraDetalhe[];
    try {
      lista = await this.ordensService.listar();
    } catch (erro) {
      this.avisos.erro(erro);
      return;
    }
    this.ordens.set(lista);
    const selecionada = lista.find(o => o.id === this.idSelecionado()) ?? lista[0];
    if (selecionada) {
      this.selecionarOrdem(selecionada);
    }
  }

  protected definirFiltro(filtro: FiltroSituacaoOrdem): void {
    this.filtroAtivo.set(filtro);
    const visiveis = this.ordensFiltradas();
    if (visiveis.length > 0 && !visiveis.some(o => o.id === this.idSelecionado())) {
      this.selecionarOrdem(visiveis[0]);
    }
  }

  protected selecionarOrdem(ordem: OrdemCompraDetalhe): void {
    this.idSelecionado.set(ordem.id);
    this.contatoEdicao.set(ordem.contatoCampo);
    this.condicaoPagamentoEdicao.set(ordem.condicaoPagamento);
    this.freteEdicao.set(ordem.frete);
    this.descontoEdicao.set(ordem.desconto);
    this.previsaoEntregaEdicao.set(ordem.previsaoEntrega);
  }

  protected atualizarFrete(valorBruto: string): void {
    const numero = Number(valorBruto.replace(',', '.'));
    this.freteEdicao.set(Number.isFinite(numero) && numero >= 0 ? numero : 0);
  }

  protected atualizarDesconto(valorBruto: string): void {
    const numero = Number(valorBruto.replace(',', '.'));
    this.descontoEdicao.set(Number.isFinite(numero) && numero >= 0 ? numero : 0);
  }

  protected async salvarAlteracoes(): Promise<void> {
    const atual = this.ordemSelecionada();
    if (this.salvando() || !atual) return;
    const dados = {
      contatoCampo: this.contatoEdicao(),
      condicaoPagamento: this.condicaoPagamentoEdicao(),
      frete: this.freteEdicao(),
      desconto: this.descontoEdicao(),
      previsaoEntrega: this.previsaoEntregaEdicao(),
    };
    this.salvando.set(true);
    try {
      await this.ordensService.salvarCondicoes(atual, dados);
    } catch (erro) {
      this.salvando.set(false);
      this.avisos.erro(erro);
      return;
    }
    this.ordens.update(lista =>
      lista.map(ordem =>
        ordem.id === atual.id
          ? {
              ...ordem,
              contatoCampo: dados.contatoCampo,
              condicaoPagamento: dados.condicaoPagamento,
              frete: dados.frete,
              desconto: dados.desconto,
              previsaoEntrega: dados.previsaoEntrega,
            }
          : ordem
      )
    );
    this.salvando.set(false);
    this.mostrarNotificacaoIlha('Alterações salvas com sucesso');
  }

  protected async enviarAoFornecedor(): Promise<void> {
    const atual = this.ordemSelecionada();
    if (this.enviando() || !atual) return;
    this.enviando.set(true);
    try {
      await this.ordensService.enviarAoFornecedor(atual.id);
    } catch (erro) {
      this.enviando.set(false);
      this.avisos.erro(erro);
      return;
    }
    this.ordens.update(lista =>
      lista.map(ordem =>
        ordem.id === atual.id
          ? {
              ...ordem,
              situacaoCodigo: 'F',
              statusRotulo: 'Enviada',
              tom: 'sent',
            }
          : ordem
      )
    );
    this.enviando.set(false);
    this.mostrarNotificacaoIlha('Ordem enviada ao fornecedor com sucesso');
  }

  protected async copiarLinkFornecedor(): Promise<void> {
    const atual = this.ordemSelecionada();
    if (!atual) return;
    const url = `${window.location.origin}/publico/oc/${atual.linkToken}`;
    try {
      await navigator.clipboard.writeText(url);
      this.mostrarNotificacaoIlha('Link da ordem copiado para a área de transferência');
    } catch {
      this.avisos.info(url);
    }
  }

  protected abrirPortalFornecedor(): void {
    const atual = this.ordemSelecionada();
    if (atual) window.open(`/publico/oc/${atual.linkToken}`, '_blank', 'noopener');
  }

  protected fecharIlha(): void {
    if (this.temporizadorIlha) {
      clearTimeout(this.temporizadorIlha);
      this.temporizadorIlha = null;
    }
    this.mensagemIlha.set('');
  }

  protected formatarMoeda(valor: number): string {
    return this.formatadorMoeda.format(valor);
  }

  protected totalDaOrdemLista(ordem: OrdemCompraDetalhe): string {
    if (ordem.id === this.idSelecionado()) {
      return this.formatarMoeda(this.totalCalculado());
    }
    return this.formatarMoeda(Math.max(0, ordem.subtotal + ordem.frete - ordem.desconto));
  }

  protected classesStatusOrdem(tom: TomSituacaoOrdem): string {
    const base =
      'inline-flex items-center px-2 py-0.5 rounded-full text-[12px] font-bold whitespace-nowrap';
    switch (tom) {
      case 'sent':
        return `${base} bg-[#E2F8FD] dark:bg-[#0F2E37] text-[#0B7A99] dark:text-[#55D8F2]`;
      case 'answered':
      case 'received':
        return `${base} bg-[#E3F5EE] dark:bg-[#12342A] text-[#13805E] dark:text-[#5EE3B4]`;
      case 'warning':
        return `${base} bg-[#FBE9EC] dark:bg-[#3A1A20] text-[#C2374B] dark:text-[#FF7A8A]`;
      case 'cancelled':
        return `${base} bg-[#EEF1F4] dark:bg-[#1E272D] text-[#5B6670] dark:text-[#9AA7B2]`;
      default:
        return `${base} bg-[#EFE8FD] dark:bg-[#2A2440] text-[#6B4FC7] dark:text-[#C3A6F7]`;
    }
  }

  protected classesRespostaItem(status: StatusRespostaItem): string {
    switch (status) {
      case 'confirmado':
        return 'relative pl-3.5 flex flex-col min-w-0 text-[#13805E] dark:text-[#5EE3B4] text-[13px] font-semibold';
      case 'divergente':
        return 'relative pl-3.5 flex flex-col min-w-0 text-[#C2374B] dark:text-[#FF7A8A] text-[13px] font-semibold';
      default:
        return 'relative pl-3.5 flex flex-col min-w-0 text-[#6B4FC7] dark:text-[#C3A6F7] text-[13px] font-semibold';
    }
  }

  protected classesPontoResposta(status: StatusRespostaItem): string {
    switch (status) {
      case 'confirmado':
        return 'absolute left-0 top-1.5 w-1.5 h-1.5 rounded-full bg-[#13805E] dark:bg-[#5EE3B4]';
      case 'divergente':
        return 'absolute left-0 top-1.5 w-1.5 h-1.5 rounded-full bg-[#C2374B] dark:bg-[#FF7A8A]';
      default:
        return 'absolute left-0 top-1.5 w-1.5 h-1.5 rounded-full bg-[#6B4FC7] dark:bg-[#C3A6F7]';
    }
  }

  private mostrarNotificacaoIlha(mensagem: string): void {
    if (this.temporizadorIlha) {
      clearTimeout(this.temporizadorIlha);
    }
    this.mensagemIlha.set(mensagem);
    this.temporizadorIlha = setTimeout(() => {
      this.mensagemIlha.set('');
      this.temporizadorIlha = null;
    }, 3600);
  }
}
