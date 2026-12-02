import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { Cotacao, Solicitacao } from '../../core/modelos';

export interface PropostaDados {
  idFornecedor: number;
  condicaoPagamento: string | null;
  formaPagamento: string | null;
  prazoEntregaDias: number | null;
  validade: string | null;
  valorFrete: number;
  valorDesconto: number;
  observacao: string | null;
  itens: { idSolicitacaoItem: number; disponivel: boolean; quantidade: number; valorUnitario: number; valorDesconto: number; marcaModelo: string | null; observacao: string | null }[];
}

@Injectable({ providedIn: 'root' })
export class CotacaoService {
  private readonly http = inject(HttpClient);

  assumir(solicitacaoId: number): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${solicitacaoId}/assumir`, null));
  }

  obterSolicitacao(id: number): Promise<Solicitacao> {
    return firstValueFrom(this.http.get<Solicitacao>(`${API}/solicitacoes/${id}`));
  }

  propostas(id: number): Promise<Cotacao[]> {
    return firstValueFrom(this.http.get<Cotacao[]>(`${API}/solicitacoes/${id}/cotacoes`));
  }

  fornecedores(busca = ''): Promise<{ id: number; nome: string; documento: string }[]> {
    return firstValueFrom(this.http.get<{ id: number; nome: string; documento: string }[]>(`${API}/geral/fornecedores`, { params: busca ? { busca } : {} }));
  }

  salvarProposta(idSolicitacao: number, idCotacao: number | null, dados: PropostaDados): Promise<unknown> {
    return firstValueFrom(idCotacao
      ? this.http.put(`${API}/cotacoes/${idCotacao}`, dados)
      : this.http.post(`${API}/solicitacoes/${idSolicitacao}/cotacoes`, dados));
  }

  excluirProposta(idCotacao: number): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${API}/cotacoes/${idCotacao}`));
  }

  enviarPropostas(id: number): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/enviar-propostas`, null));
  }

  compradores(): Promise<{ id: number; nome: string; filiais: number[] }[]> {
    return firstValueFrom(this.http.get<{ id: number; nome: string; filiais: number[] }[]>(`${API}/cotacoes/compradores`));
  }

  redistribuir(ids: number[], idComprador: number): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/cotacoes/redistribuir`, { ids, idComprador }));
  }

  devolver(id: number, motivo: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/devolver`, { motivo }));
  }

  emitirOc(id: number, previsaoEntrega: string | null, observacao: string | null): Promise<{ id: number }> {
    return firstValueFrom(this.http.post<{ id: number }>(`${API}/solicitacoes/${id}/emitir-oc`, { previsaoEntrega, observacao }));
  }
}
