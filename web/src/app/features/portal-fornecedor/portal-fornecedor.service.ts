import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { numeroOc } from '../../shared/situacoes';

export interface ItemPortalFornecedor {
  id: number;
  numero: string;
  nome: string;
  detalhe: string;
  unidade: string;
  quantidadeSolicitada: number;
  quantidadeConfirmada: number;
  prazoEntregaDias: number;
  marcaModelo: string;
  observacao: string;
}

export interface OrdemPortalFornecedor {
  numeroOc: string;
  empresaCompradora: string;
  filial: string;
  cnpjCompradora: string;
  fornecedor: string;
  valorTotalFormatado: string;
  condicaoPagamento: string;
  previsaoEntrega: string;
  contatoComprador: string;
  validadeTitulo: string;
  validadeDetalhe: string;
  respondida: boolean;
  itens: ItemPortalFornecedor[];
}

interface OrdemPublicaApi {
  numero: number;
  situacao: string;
  respondida: boolean;
  expiraEm: string;
  filialRazaoSocial: string;
  filialNome: string;
  filialCnpj: string;
  fornecedor: string;
  contatoFornecedor: string | null;
  condicaoPagamento: string | null;
  formaPagamento: string | null;
  previsaoEntrega: string | null;
  valorTotal: number;
  itens: {
    id: number;
    sequencia: number;
    descricao: string;
    quantidade: number;
    unidade: string;
    marcaModelo: string | null;
    quantidadeConfirmada: number | null;
    prazoEntrega: string | null;
    marcaModeloFornecedor: string | null;
    observacaoFornecedor: string | null;
  }[];
}

@Injectable({ providedIn: 'root' })
export class PortalFornecedorService {
  private readonly http = inject(HttpClient);

  async obterOrdem(token: string): Promise<OrdemPortalFornecedor> {
    const dados = await firstValueFrom(
      this.http.get<OrdemPublicaApi>(`${API}/publico/oc/${encodeURIComponent(token)}`)
    );
    return this.mapearDaApi(dados);
  }

  async enviarResposta(
    token: string,
    itens: ItemPortalFornecedor[]
  ): Promise<void> {
    const payload = {
      recusar: false,
      motivo: null,
      itens: itens.map(item => ({
        idItem: item.id,
        quantidadeConfirmada: Number(item.quantidadeConfirmada),
        prazoEntrega: this.somarDiasUteisIso(Number(item.prazoEntregaDias)),
        marcaModelo: item.marcaModelo.trim() || null,
        observacao: item.observacao.trim() || null,
      })),
    };
    await firstValueFrom(
      this.http.post(`${API}/publico/oc/${encodeURIComponent(token)}/resposta`, payload)
    );
  }

  async recusarOrdem(token: string, motivo: string): Promise<void> {
    const payload = {
      recusar: true,
      motivo: motivo.trim(),
      itens: null,
    };
    await firstValueFrom(
      this.http.post(`${API}/publico/oc/${encodeURIComponent(token)}/resposta`, payload)
    );
  }

  private mapearDaApi(api: OrdemPublicaApi): OrdemPortalFornecedor {
    const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const diasRestantes = Math.max(
      1,
      Math.ceil((new Date(api.expiraEm).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    );
    return {
      numeroOc: numeroOc(api.numero),
      empresaCompradora: api.filialRazaoSocial || 'Omniflow Equipamentos Ltda',
      filial: api.filialNome,
      cnpjCompradora: api.filialCnpj,
      fornecedor: api.fornecedor,
      valorTotalFormatado: moeda.format(api.valorTotal),
      condicaoPagamento:
        [api.condicaoPagamento, api.formaPagamento].filter(Boolean).join(' · ') || 'A combinar',
      previsaoEntrega: api.previsaoEntrega ? this.formatarDataCurta(api.previsaoEntrega) : 'A confirmar',
      contatoComprador: api.contatoFornecedor || 'Equipe de Compras',
      validadeTitulo: `Link válido por mais ${diasRestantes} ${diasRestantes === 1 ? 'dia' : 'dias'}`,
      validadeDetalhe: `Expira em ${this.formatarDataCompleta(api.expiraEm)}`,
      respondida: api.respondida,
      itens: api.itens.map((item, idx) => ({
        id: item.id,
        numero: String(item.sequencia ?? idx + 1).padStart(2, '0'),
        nome: item.descricao,
        detalhe: item.marcaModelo || 'Conforme especificação da ordem de compra',
        unidade: `${item.unidade.toUpperCase()}.`,
        quantidadeSolicitada: item.quantidade,
        quantidadeConfirmada: item.quantidadeConfirmada ?? item.quantidade,
        prazoEntregaDias: 7,
        marcaModelo: item.marcaModeloFornecedor ?? item.marcaModelo ?? '',
        observacao: item.observacaoFornecedor ?? '',
      })),
    };
  }

  private somarDiasUteisIso(dias: number): string {
    const data = new Date();
    data.setDate(data.getDate() + Math.max(0, Number.isFinite(dias) ? dias : 0));
    return data.toISOString();
  }

  private formatarDataCurta(iso: string): string {
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return iso;
    const dia = String(data.getDate()).padStart(2, '0');
    const meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
    return `${dia} ${meses[data.getMonth()]} ${data.getFullYear()}`;
  }

  private formatarDataCompleta(iso: string): string {
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return iso;
    return data.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }
}
