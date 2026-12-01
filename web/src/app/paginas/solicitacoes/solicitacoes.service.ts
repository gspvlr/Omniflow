import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { AprovadorElegivel, Conversa, Cotacao, EtapaAprovacao, Historico, Opcao, Solicitacao, SolicitacaoDados, SolicitacaoResumo } from '../../core/modelos';

@Injectable({ providedIn: 'root' })
export class SolicitacoesService {
  private readonly http = inject(HttpClient);

  listar(situacao: string, todas = false): Promise<SolicitacaoResumo[]> {
    let params = new HttpParams();
    if (situacao) params = params.set('situacao', situacao);
    if (todas) params = params.set('todas', true);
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

  rota(id: number): Promise<EtapaAprovacao[]> {
    return firstValueFrom(this.http.get<EtapaAprovacao[]>(`${API}/solicitacoes/${id}/aprovacoes`));
  }

  conversa(id: number, depois = 0, rota = 'solicitacoes'): Promise<Conversa> {
    return firstValueFrom(this.http.get<Conversa>(`${API}/${rota}/${id}/conversa`, { params: new HttpParams().set('depois', depois) }));
  }

  enviarMensagem(id: number, texto: string, mencionados: number[] = [], rota = 'solicitacoes'): Promise<{ id: number }> {
    return firstValueFrom(this.http.post<{ id: number }>(`${API}/${rota}/${id}/conversa`, { texto, mencionados }));
  }

  enviarAnexo(id: number, arquivo: Blob, nome: string, texto: string, mencionados: number[] = [], rota = 'solicitacoes'): Promise<{ id: number }> {
    const corpo = new FormData();
    corpo.append('arquivo', arquivo, nome);
    corpo.append('texto', texto);
    corpo.append('mencionados', mencionados.join(','));
    return firstValueFrom(this.http.post<{ id: number }>(`${API}/${rota}/${id}/conversa/anexo`, corpo));
  }

  anexo(id: number, idMensagem: number, rota = 'solicitacoes'): Promise<Blob> {
    return firstValueFrom(this.http.get(`${API}/${rota}/${id}/conversa/${idMensagem}/anexo`, { responseType: 'blob' }));
  }

  reagir(id: number, idMensagem: number, emoji: string, rota = 'solicitacoes'): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/${rota}/${id}/conversa/${idMensagem}/reacao`, { emoji }));
  }

  marcarLidas(id: number, ateId: number, rota = 'solicitacoes'): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/${rota}/${id}/conversa/lidas`, { ateId }));
  }

  naoLidas(): Promise<{ idSolicitacao: number; quantidade: number }[]> {
    return firstValueFrom(this.http.get<{ idSolicitacao: number; quantidade: number }[]>(`${API}/solicitacoes/conversas/nao-lidas`));
  }

  departamentos(): Promise<Opcao[]> {
    return firstValueFrom(this.http.get<Opcao[]>(`${API}/geral/departamentos`));
  }
}
