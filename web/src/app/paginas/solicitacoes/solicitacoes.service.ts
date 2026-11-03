import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { AprovadorElegivel, Cotacao, Historico, Opcao, Solicitacao, SolicitacaoDados, SolicitacaoResumo } from '../../core/modelos';

@Injectable({ providedIn: 'root' })
export class SolicitacoesService {
  private readonly http = inject(HttpClient);

  listar(situacao: string): Promise<SolicitacaoResumo[]> {
    const params = situacao ? new HttpParams().set('situacao', situacao) : undefined;
    return firstValueFrom(this.http.get<SolicitacaoResumo[]>(`${API}/solicitacoes`, { params }));
  }

  obter(id: number): Promise<Solicitacao> {
    return firstValueFrom(this.http.get<Solicitacao>(`${API}/solicitacoes/${id}`));
  }

  criar(dados: SolicitacaoDados): Promise<{ id: number; numero: number }> {
    return firstValueFrom(this.http.post<{ id: number; numero: number }>(`${API}/solicitacoes`, dados));
  }

  editar(id: number, dados: SolicitacaoDados): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/solicitacoes/${id}`, dados));
  }

  enviar(id: number): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/enviar`, null));
  }

  cancelar(id: number, motivo: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/cancelar`, { motivo }));
  }

  propostas(id: number): Promise<Cotacao[]> {
    return firstValueFrom(this.http.get<Cotacao[]>(`${API}/solicitacoes/${id}/cotacoes`));
  }

  aprovadoresElegiveis(id: number, idCotacao: number): Promise<AprovadorElegivel[]> {
    const params = new HttpParams().set('idCotacao', idCotacao);
    return firstValueFrom(this.http.get<AprovadorElegivel[]>(`${API}/solicitacoes/${id}/aprovadores-elegiveis`, { params }));
  }

  escolher(id: number, idCotacao: number, idAprovador: number, motivo: string | null): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/escolher`, { idCotacao, idAprovador, motivo }));
  }

  pedirCotacoes(id: number, motivo: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/pedir-cotacoes`, { motivo }));
  }

  puxarDeVolta(id: number): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/puxar-de-volta`, null));
  }

  reabrir(id: number): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${id}/reabrir`, null));
  }

  historico(id: number): Promise<Historico[]> {
    return firstValueFrom(this.http.get<Historico[]>(`${API}/solicitacoes/${id}/historico`));
  }

  departamentos(): Promise<Opcao[]> {
    return firstValueFrom(this.http.get<Opcao[]>(`${API}/geral/departamentos`));
  }
}
