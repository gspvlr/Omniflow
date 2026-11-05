import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { Filial, FilialDados } from '../../core/modelos';

@Injectable({ providedIn: 'root' })
export class FiliaisService {
  private readonly http = inject(HttpClient);

  listar(): Promise<Filial[]> {
    return firstValueFrom(this.http.get<Filial[]>(`${API}/filiais`));
  }

  criar(dados: FilialDados): Promise<{ id: number }> {
    return firstValueFrom(this.http.post<{ id: number }>(`${API}/filiais`, dados));
  }

  editar(id: number, dados: FilialDados): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/filiais/${id}`, dados));
  }

  alterarSituacao(id: number, ativo: boolean): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/filiais/${id}/situacao`, { ativo }));
  }
}
