import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { Alcada, AlcadaDados, ApoioAlcadas } from '../../core/modelos';

@Injectable({ providedIn: 'root' })
export class AlcadasService {
  private readonly http = inject(HttpClient);

  listar(): Promise<Alcada[]> {
    return firstValueFrom(this.http.get<Alcada[]>(`${API}/alcadas`));
  }

  apoio(): Promise<ApoioAlcadas> {
    return firstValueFrom(this.http.get<ApoioAlcadas>(`${API}/alcadas/apoio`));
  }

  excluir(id: number): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${API}/alcadas/${id}`));
  }

  criar(dados: AlcadaDados): Promise<{ id: number }> {
    return firstValueFrom(this.http.post<{ id: number }>(`${API}/alcadas`, dados));
  }

  criarLote(dados: { idUsuario: number; departamentos: number[]; filiais: number[]; valor: number; ativo: boolean; substituir: boolean }): Promise<{ criadas: number; atualizadas: number; mantidas: number }> {
    return firstValueFrom(this.http.post<{ criadas: number; atualizadas: number; mantidas: number }>(`${API}/alcadas/lote`, dados));
  }

  editarValor(id: number, valor: number): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/alcadas/${id}`, { valor }));
  }

  alterarSituacao(id: number, ativo: boolean): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/alcadas/${id}/situacao`, { ativo }));
  }
}
