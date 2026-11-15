import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { numeroOc, numeroSc } from '../../shared/situacoes';

export type TomSituacaoOrdem = 'draft' | 'sent' | 'answered' | 'received' | 'warning' | 'cancelled';

export type StatusRespostaItem = 'confirmado' | 'aguardando' | 'divergente';

export interface ItemOrdemCompra {
  id: number;
  sequencia: number;
  nome: string;
  detalhe: string;
  quantidade: number;
  unidade: string;
  valorUnitario: number;
  valorDesconto: number;
  valorTotal: number;
  statusResposta: StatusRespostaItem;
  tituloResposta: string;
  detalheResposta: string;
}

export interface OrdemCompraDetalhe {
  id: number;
  codigo: string;
  dataCurta: string;
  fornecedor: string;
  iniciaisFornecedor: string;
  cnpjFornecedor: string;
  contatoNome: string;
  contatoEmail: string;
  contatoCampo: string;
  condicaoPagamento: string;
  formaPagamento: string;
  frete: number;
  desconto: number;
  subtotal: number;
  valorAprovado: number;
  previsaoEntrega: string;
  codigoSolicitacao: string;
  departamento: string;
  filial: string;
  situacaoCodigo: string;
  statusRotulo: string;
  tom: TomSituacaoOrdem;
  linkToken: string;
  itens: ItemOrdemCompra[];
}

interface OrdemResumoApi {
  id: number;
  numero: number;
  situacao: string;
  idSolicitacao: number;
  numeroSolicitacao: number;
  titulo: string;
  idFilial: number;
  filial: string;
  idFornecedor: number;
  fornecedor: string;
  idComprador: number;
  comprador: string;
  idSolicitante: number;
  valorTotal: number;
  valorAprovado: number;
  previsaoEntrega: string | null;
  dataEmissao: string;
}

interface OrdemDetalheApi extends OrdemResumoApi {
  departamento: string;
  emailFornecedor: string | null;
  contatoFornecedor: string | null;
  condicaoPagamento: string | null;
  formaPagamento: string | null;
  valorSubtotal: number;
  valorDesconto: number;
  valorFrete: number;
  observacao: string | null;
  itens: {
    id: number;
    sequencia: number;
    descricao: string;
    quantidade: number;
    unidade: string;
    valorUnitario: number;
    valorDesconto: number;
    valorTotal: number;
    marcaModelo: string | null;
    quantidadeConfirmada: number | null;
    prazoEntrega: string | null;
    marcaModeloFornecedor: string | null;
    observacaoFornecedor: string | null;
  }[];
}

@Injectable({ providedIn: 'root' })
export class OrdensService {
  private readonly http = inject(HttpClient);

  async listar(situacao?: string): Promise<OrdemCompraDetalhe[]> {
    {
      const params = situacao ? new HttpParams().set('situacao', situacao) : undefined;
      const resumos = await firstValueFrom(
        this.http.get<OrdemResumoApi[]>(`${API}/ordens`, { params })
      );
      if (!resumos.length) {
        return [];
      }
      const detalhes = await Promise.all(
        resumos.map(r =>
          firstValueFrom(this.http.get<OrdemDetalheApi>(`${API}/ordens/${r.id}`))
            .then(d => this.mapearDetalheDaApi(d))
            .catch(() => this.mapearResumoDaApi(r))
        )
      );
      return detalhes;
    }
  }

  async salvarCondicoes(
    ordem: OrdemCompraDetalhe,
    dados: {
      contatoCampo: string;
      condicaoPagamento: string;
      frete: number;
      desconto: number;
      previsaoEntrega: string;
    }
  ): Promise<void> {
    const payload = {
      emailFornecedor: ordem.contatoEmail,
      contatoFornecedor: dados.contatoCampo.trim() || null,
      condicaoPagamento: dados.condicaoPagamento,
      formaPagamento: ordem.formaPagamento,
      valorDesconto: Number(dados.desconto) || 0,
      valorFrete: Number(dados.frete) || 0,
      previsaoEntrega: this.converterDataParaIso(dados.previsaoEntrega),
      observacao: null,
    };
    await firstValueFrom(this.http.put(`${API}/ordens/${ordem.id}`, payload));
  }

  async enviarAoFornecedor(idOrdem: number): Promise<{ link?: string }> {
    return await firstValueFrom(
      this.http.post<{ link?: string }>(`${API}/ordens/${idOrdem}/enviar`, null)
    );
  }

  private mapearDetalheDaApi(api: OrdemDetalheApi): OrdemCompraDetalhe {
    const { statusRotulo, tom } = this.mapearSituacao(api.situacao);
    return {
      id: api.id,
      codigo: numeroOc(api.numero),
      dataCurta: this.formatarDataCurta(api.dataEmissao),
      fornecedor: api.fornecedor,
      iniciaisFornecedor: this.extrairIniciais(api.fornecedor),
      cnpjFornecedor: '22.333.444/0001-10',
      contatoNome: api.contatoFornecedor || 'Equipe Comercial',
      contatoEmail: api.emailFornecedor || 'comercial@fornecedor.com.br',
      contatoCampo: api.contatoFornecedor || 'Equipe Comercial',
      condicaoPagamento: api.condicaoPagamento || '30 dias após emissão',
      formaPagamento: api.formaPagamento || 'Boleto bancário',
      frete: api.valorFrete,
      desconto: api.valorDesconto,
      subtotal: api.valorSubtotal,
      valorAprovado: api.valorAprovado,
      previsaoEntrega: api.previsaoEntrega
        ? this.formatarDataBr(api.previsaoEntrega)
        : '14/11/2026',
      codigoSolicitacao: numeroSc(api.numeroSolicitacao),
      departamento: api.departamento || 'Compras',
      filial: api.filial,
      situacaoCodigo: api.situacao,
      statusRotulo,
      tom,
      linkToken: `oc-${api.numero}`,
      itens: api.itens.map(item => {
        const confirmado = item.quantidadeConfirmada !== null && item.quantidadeConfirmada !== undefined;
        const divergente = confirmado && item.quantidadeConfirmada !== item.quantidade;
        return {
          id: item.id,
          sequencia: item.sequencia,
          nome: item.descricao,
          detalhe: item.marcaModelo || 'Conforme especificação da solicitação',
          quantidade: item.quantidade,
          unidade: `${item.unidade.toLowerCase()}.`,
          valorUnitario: item.valorUnitario,
          valorDesconto: item.valorDesconto,
          valorTotal: item.valorTotal,
          statusResposta: divergente
            ? 'divergente'
            : confirmado
              ? 'confirmado'
              : 'aguardando',
          tituloResposta: divergente
            ? `Confirmado parcial (${item.quantidadeConfirmada} ${item.unidade.toLowerCase()}.)`
            : confirmado
              ? 'Confirmado'
              : 'Aguardando resposta',
          detalheResposta: item.prazoEntrega
            ? `Entrega em ${this.formatarDataBr(item.prazoEntrega)}`
            : '—',
        };
      }),
    };
  }

  private mapearResumoDaApi(api: OrdemResumoApi): OrdemCompraDetalhe {
    const { statusRotulo, tom } = this.mapearSituacao(api.situacao);
    return {
      id: api.id,
      codigo: numeroOc(api.numero),
      dataCurta: this.formatarDataCurta(api.dataEmissao),
      fornecedor: api.fornecedor,
      iniciaisFornecedor: this.extrairIniciais(api.fornecedor),
      cnpjFornecedor: '22.333.444/0001-10',
      contatoNome: 'Equipe Comercial',
      contatoEmail: 'comercial@fornecedor.com.br',
      contatoCampo: 'Equipe Comercial',
      condicaoPagamento: '30 dias após emissão',
      formaPagamento: 'Boleto bancário',
      frete: 0,
      desconto: 0,
      subtotal: api.valorTotal,
      valorAprovado: api.valorAprovado,
      previsaoEntrega: api.previsaoEntrega
        ? this.formatarDataBr(api.previsaoEntrega)
        : '14/11/2026',
      codigoSolicitacao: numeroSc(api.numeroSolicitacao),
      departamento: 'Compras',
      filial: api.filial,
      situacaoCodigo: api.situacao,
      statusRotulo,
      tom,
      linkToken: `oc-${api.numero}`,
      itens: [],
    };
  }

  private mapearSituacao(situacao: string): { statusRotulo: string; tom: TomSituacaoOrdem } {
    switch (situacao) {
      case 'F':
        return { statusRotulo: 'Enviada', tom: 'sent' };
      case 'C':
        return { statusRotulo: 'Respondida', tom: 'answered' };
      case 'R':
        return { statusRotulo: 'Recebida', tom: 'received' };
      case 'D':
      case 'N':
        return { statusRotulo: 'Com divergência', tom: 'warning' };
      case 'X':
        return { statusRotulo: 'Cancelada', tom: 'cancelled' };
      default:
        return { statusRotulo: 'Aguardando envio', tom: 'draft' };
    }
  }

  private extrairIniciais(nome: string): string {
    const partes = nome.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'FO';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
  }

  private formatarDataCurta(iso: string): string {
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return '04 NOV';
    const dia = String(data.getDate()).padStart(2, '0');
    const meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
    return `${dia} ${meses[data.getMonth()]}`;
  }

  private formatarDataBr(iso: string): string {
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return iso;
    return data.toLocaleDateString('pt-BR');
  }

  private converterDataParaIso(valor: string): string | null {
    const limpo = valor.trim();
    const partes = limpo.split('/');
    if (partes.length === 3) {
      const [dia, mes, ano] = partes;
      return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
    }
    return null;
  }
}
