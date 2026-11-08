import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { Fornecedor, FornecedorDados } from '../../core/modelos';

@Injectable({ providedIn: 'root' })
export class FornecedoresService {
  private readonly http = inject(HttpClient);

  listar(): Promise<Fornecedor[]> {
    return firstValueFrom(this.http.get<Fornecedor[]>(`${API}/fornecedores`));
  }

  criar(dados: FornecedorDados): Promise<{ id: number }> {
    return firstValueFrom(this.http.post<{ id: number }>(`${API}/fornecedores`, dados));
  }

  editar(id: number, dados: FornecedorDados): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/fornecedores/${id}`, dados));
  }

  alterarSituacao(id: number, ativo: boolean): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/fornecedores/${id}/situacao`, { ativo }));
  }
}
