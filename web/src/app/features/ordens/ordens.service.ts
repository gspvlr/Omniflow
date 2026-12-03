import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { numeroOc, numeroSc } from '../../shared/situacoes';

export type TomSituacaoOrdem = 'draft' | 'approval' | 'sent' | 'answered' | 'received' | 'warning' | 'cancelled';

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
  titulo: string;
  comprador: string;
  idComprador: number;
  dataEmissao: string;
  departamento: string;
  filial: string;
  situacaoCodigo: string;
  statusRotulo: string;
  tom: TomSituacaoOrdem;
  itens: ItemOrdemCompra[];
}

interface OrdemResumoApi {
  id: number;
  numero: number;
  situacao: string;
  idSolicitacao: number;
  numeroSolicitacao: number;
  titulo: string;
  departamento: string;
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

export interface OrdemCompleta extends OrdemDetalheApi {
  razaoSocialFornecedor: string | null;
  documentoFornecedor: string | null;
  telefoneFornecedor: string | null;
  filialRazaoSocial: string | null;
  filialCnpj: string | null;
  filialEndereco: string | null;
  filialIe: string | null;
  filialCidade: string | null;
  filialUf: string | null;
  centroCusto: string | null;
  solicitante: string | null;
  aprovadoPor: string | null;
  dataAprovacao: string | null;
  respostaFornecedor: string | null;
  motivoCancelamento: string | null;
  dataEnvioFornecedor: string | null;
  dataResposta: string | null;
  dataRecebimento: string | null;
  recebidoPor: string | null;
  revisaoSituacao: 'P' | 'A' | 'R' | null;
  revisaoAprovador: string | null;
  revisaoMotivo: string | null;
  revisaoValorAnterior: number | null;
  revisaoJustificativa: string | null;
  revisaoDataEnvio: string | null;
}

export interface AprovadorElegivel {
  idUsuario: number;
  nome: string;
  valorAlcada: number;
}

export interface HistoricoOrdem {
  dataHora: string;
  acao: string;
  usuario: string | null;
  detalhes: string | null;
}

export interface EnvioOrdem {
  link: string;
  expiraEm: string;
  email: string;
  emailEnviado: boolean;
}

export interface DadosOrdem {
  emailFornecedor: string | null;
  contatoFornecedor: string | null;
  condicaoPagamento: string | null;
  formaPagamento: string | null;
  valorDesconto: number;
  valorFrete: number;
  previsaoEntrega: string | null;
  observacao: string | null;
  idAprovador?: number | null;
  motivoRevisao?: string | null;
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
      return resumos.map(r => this.mapearResumoDaApi(r));
    }
  }

  obter(id: number): Promise<OrdemCompleta> {
    return firstValueFrom(this.http.get<OrdemCompleta>(`${API}/ordens/${id}`));
  }

  historico(id: number): Promise<HistoricoOrdem[]> {
    return firstValueFrom(this.http.get<HistoricoOrdem[]>(`${API}/ordens/${id}/historico`));
  }

  enviar(id: number, canal: 'email' | 'whatsapp' | 'manual'): Promise<EnvioOrdem> {
    return firstValueFrom(this.http.post<EnvioOrdem>(`${API}/ordens/${id}/enviar`, { canal }));
  }

  editar(id: number, dados: DadosOrdem): Promise<void> {
    return firstValueFrom(this.http.put<void>(`${API}/ordens/${id}`, dados));
  }

  aprovadores(id: number, valor: number): Promise<AprovadorElegivel[]> {
    return firstValueFrom(this.http.get<AprovadorElegivel[]>(`${API}/ordens/${id}/aprovadores-elegiveis`, { params: { valor } }));
  }

  receber(id: number): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${API}/ordens/${id}/receber`, null));
  }

  aceitarDivergencia(id: number): Promise<void> {
    return firstValueFrom(this.http.post<void>(`${API}/ordens/${id}/aceitar-divergencia`, null));
  }

  private mapearResumoDaApi(api: OrdemResumoApi): OrdemCompraDetalhe {
    const { statusRotulo, tom } = this.mapearSituacao(api.situacao);
    return {
      id: api.id,
      codigo: numeroOc(api.numero),
      dataCurta: this.formatarDataCurta(api.dataEmissao),
      fornecedor: api.fornecedor,
      iniciaisFornecedor: this.extrairIniciais(api.fornecedor),
      contatoNome: '',
      contatoEmail: '',
      contatoCampo: '',
      condicaoPagamento: '',
      formaPagamento: '',
      frete: 0,
      desconto: 0,
      subtotal: api.valorTotal,
      valorAprovado: api.valorAprovado,
      previsaoEntrega: api.previsaoEntrega
        ? this.formatarDataBr(api.previsaoEntrega)
        : '',
      codigoSolicitacao: numeroSc(api.numeroSolicitacao),
      titulo: api.titulo,
      comprador: api.comprador,
      idComprador: api.idComprador,
      dataEmissao: api.dataEmissao,
      departamento: api.departamento,
      filial: api.filial,
      situacaoCodigo: api.situacao,
      statusRotulo,
      tom,
      itens: [],
    };
  }

  private mapearSituacao(situacao: string): { statusRotulo: string; tom: TomSituacaoOrdem } {
    switch (situacao) {
      case 'A':
        return { statusRotulo: 'Em aprovação', tom: 'approval' };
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
}
