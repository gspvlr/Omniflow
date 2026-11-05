import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { Departamento, DepartamentoDados } from '../../core/modelos';

@Injectable({ providedIn: 'root' })
export class DepartamentosService {
  private readonly http = inject(HttpClient);

  listar(): Promise<Departamento[]> {
    return firstValueFrom(this.http.get<Departamento[]>(`${API}/departamentos`));
  }

  criar(dados: DepartamentoDados): Promise<{ id: number }> {
    return firstValueFrom(this.http.post<{ id: number }>(`${API}/departamentos`, dados));
  }

  editar(id: number, dados: DepartamentoDados): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/departamentos/${id}`, dados));
  }

  alterarSituacao(id: number, ativo: boolean): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/departamentos/${id}/situacao`, { ativo }));
  }
}
