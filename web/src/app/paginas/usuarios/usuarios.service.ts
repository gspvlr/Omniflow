import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { ApoioUsuarios, Usuario, UsuarioDados, UsuarioResumo } from '../../core/modelos';

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);

  listar(): Promise<UsuarioResumo[]> {
    return firstValueFrom(this.http.get<UsuarioResumo[]>(`${API}/usuarios`));
  }

  apoio(): Promise<ApoioUsuarios> {
    return firstValueFrom(this.http.get<ApoioUsuarios>(`${API}/usuarios/apoio`));
  }

  obter(id: number): Promise<Usuario> {
    return firstValueFrom(this.http.get<Usuario>(`${API}/usuarios/${id}`));
  }

  criar(dados: UsuarioDados): Promise<{ id: number; emailEnviado: boolean }> {
    return firstValueFrom(this.http.post<{ id: number; emailEnviado: boolean }>(`${API}/usuarios`, dados));
  }

  editar(id: number, dados: UsuarioDados): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/usuarios/${id}`, dados));
  }

  alterarSituacao(id: number, ativo: boolean): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/usuarios/${id}/situacao`, { ativo }));
  }

  reenviarAcesso(id: number): Promise<{ emailEnviado: boolean }> {
    return firstValueFrom(this.http.post<{ emailEnviado: boolean }>(`${API}/usuarios/${id}/reenviar-acesso`, null));
  }
}
