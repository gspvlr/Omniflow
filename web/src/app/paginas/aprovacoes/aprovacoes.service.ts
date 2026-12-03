import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { AprovacaoGeral, AprovacaoPendente } from '../../core/modelos';

export interface RevisaoPendente {
  idRevisao: number;
  idOrdem: number;
  numero: number;
  titulo: string;
  fornecedor: string;
  filial: string;
  departamento: string;
  solicitante: string;
  valorAnterior: number;
  valor: number;
  motivo: string;
  idAprovador: number;
  aprovador: string;
  comoSuperior: boolean;
  dataEnvio: string;
}

@Injectable({ providedIn: 'root' })
export class AprovacoesService {
  private readonly http = inject(HttpClient);
  readonly contagem = signal(0);

  async contar(): Promise<void> {
    const [sol, rev] = await Promise.all([this.pendentes().catch(() => []), this.revisoes().catch(() => [])]);
    this.contagem.set(sol.length + rev.length);
  }

  pendentes(): Promise<AprovacaoPendente[]> {
    return firstValueFrom(this.http.get<AprovacaoPendente[]>(`${API}/aprovacoes/pendentes`));
  }

  geral(): Promise<AprovacaoGeral[]> {
    return firstValueFrom(this.http.get<AprovacaoGeral[]>(`${API}/aprovacoes/geral`));
  }

  aprovar(idSolicitacao: number, justificativa: string | null): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${idSolicitacao}/aprovar`, { justificativa }));
  }

  revisoes(): Promise<RevisaoPendente[]> {
    return firstValueFrom(this.http.get<RevisaoPendente[]>(`${API}/ordens/revisoes-pendentes`));
  }

  decidirRevisao(idOrdem: number, aprovar: boolean, justificativa: string | null): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/ordens/${idOrdem}/revisao/${aprovar ? 'aprovar' : 'reprovar'}`, { justificativa }));
  }

  reprovar(idSolicitacao: number, justificativa: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${idSolicitacao}/reprovar`, { justificativa }));
  }
}
