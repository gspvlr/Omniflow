import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { Cotacao, Prioridade, Solicitacao, SolicitacaoResumo } from '../../core/modelos';
import { numeroSc } from '../../shared/situacoes';

export type TomPrioridade = 'urgent' | 'high' | 'normal' | 'low';

export interface CotacaoFilaItem {
  id: string;
  solicitacaoId: number;
  date: string;
  priority: string;
  prioridadeCodigo: Prioridade;
  tone: TomPrioridade;
  title: string;
  summary: string;
  department: string;
  departmentInitials: string;
  assumed?: boolean;
  situacao: string;
  idComprador: number | null;
}

const ROTULO_PRIORIDADE: Record<Prioridade, { rotulo: string; tom: TomPrioridade }> = {
  URGENTE: { rotulo: 'Urgente', tom: 'urgent' },
  ALTA: { rotulo: 'Alta', tom: 'high' },
  NORMAL: { rotulo: 'Normal', tom: 'normal' },
  BAIXA: { rotulo: 'Baixa', tom: 'low' },
};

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

  async listarFila(): Promise<CotacaoFilaItem[]> {
    const resposta = await firstValueFrom(this.http.get<SolicitacaoResumo[]>(`${API}/cotacoes/fila`));
    return (resposta ?? []).map(s => this.mapearResumo(s));
  }

  assumir(solicitacaoId: number): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${solicitacaoId}/assumir`, null));
  }

  async listarAprovadas(): Promise<CotacaoFilaItem[]> {
    const resposta = await firstValueFrom(this.http.get<SolicitacaoResumo[]>(`${API}/solicitacoes`, { params: { situacao: 'A', todas: true } }));
    return resposta.map(s => this.mapearResumo(s));
  }

  obterSolicitacao(id: number): Promise<Solicitacao> {
    return firstValueFrom(this.http.get<Solicitacao>(`${API}/solicitacoes/${id}`));
  }

  propostas(id: number): Promise<Cotacao[]> {
    return firstValueFrom(this.http.get<Cotacao[]>(`${API}/solicitacoes/${id}/cotacoes`));
  }

  fornecedores(): Promise<{ id: number; nome: string }[]> {
    return firstValueFrom(this.http.get<{ id: number; nome: string }[]>(`${API}/geral/fornecedores`));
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

  devolver(id: number, motivo: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/devolver`, { motivo }));
  }

  emitirOc(id: number, previsaoEntrega: string | null, observacao: string | null): Promise<{ id: number }> {
    return firstValueFrom(this.http.post<{ id: number }>(`${API}/solicitacoes/${id}/emitir-oc`, { previsaoEntrega, observacao }));
  }

  private mapearResumo(s: SolicitacaoResumo): CotacaoFilaItem {
    const infoPrioridade = ROTULO_PRIORIDADE[s.prioridade] ?? ROTULO_PRIORIDADE.NORMAL;
    const dataRef = s.dataEnvio ?? s.dataCriacao;
    return {
      id: numeroSc(s.numero),
      solicitacaoId: s.id,
      date: this.formatarData(dataRef),
      priority: infoPrioridade.rotulo,
      prioridadeCodigo: s.prioridade,
      tone: infoPrioridade.tom,
      title: s.titulo,
      summary: `${s.quantidadeItens} ${s.quantidadeItens === 1 ? 'item solicitado' : 'itens solicitados'} · ${s.filial}`,
      department: s.departamento,
      departmentInitials: s.departamento.slice(0, 2).toUpperCase(),
      assumed: s.situacao === 'Q',
      situacao: s.situacao,
      idComprador: s.idComprador,
    };
  }

  private formatarData(iso: string): string {
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return iso;
    const dia = String(data.getDate()).padStart(2, '0');
    const meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
    const mes = meses[data.getMonth()];
    const ano = data.getFullYear();
    const hora = String(data.getHours()).padStart(2, '0');
    const min = String(data.getMinutes()).padStart(2, '0');
    return `${dia} ${mes} ${ano} · ${hora}:${min}`;
  }
}
