import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { AprovacaoPendente } from '../../core/modelos';

@Injectable({ providedIn: 'root' })
export class AprovacoesService {
  private readonly http = inject(HttpClient);

  pendentes(): Promise<AprovacaoPendente[]> {
    return firstValueFrom(this.http.get<AprovacaoPendente[]>(`${API}/aprovacoes/pendentes`));
  }

  aprovar(idSolicitacao: number, justificativa: string | null): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${idSolicitacao}/aprovar`, { justificativa }));
  }

  reprovar(idSolicitacao: number, justificativa: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${idSolicitacao}/reprovar`, { justificativa }));
  }
}
