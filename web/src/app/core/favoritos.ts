import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API, AuthService } from './auth';
import { AvisosService } from './avisos';

export interface Favorito {
  idModulo: number;
  descricao: string;
  grupo: string;
  url: string;
}

export interface Pendencia {
  chave: string;
  titulo: string;
  quantidade: number;
  url: string;
}

export const LIMITE_FAVORITOS = 5;

@Injectable({ providedIn: 'root' })
export class FavoritosService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private carregado?: Promise<void>;
  private usuarioAtual: number | null = null;
  readonly lista = signal<Favorito[]>([]);
  readonly ids = computed(() => new Set(this.lista().map(f => f.idModulo)));

  constructor() {
    effect(() => {
      const id = this.auth.usuario()?.id ?? null;
      if (id !== this.usuarioAtual) {
        this.usuarioAtual = id;
        this.carregado = undefined;
        this.lista.set([]);
      }
    });
  }

  carregar(forcar = false): Promise<void> {
    if (!this.carregado || forcar) {
      this.carregado = firstValueFrom(this.http.get<Favorito[]>(`${API}/inicio/favoritos`))
        .then(lista => this.lista.set(lista))
        .catch(erro => {
          this.carregado = undefined;
          throw erro;
        });
    }
    return this.carregado;
  }

  async alternar(idModulo: number): Promise<void> {
    try {
      const { favorito } = await firstValueFrom(this.http.post<{ favorito: boolean }>(`${API}/inicio/favoritos/${idModulo}`, null));
      await this.carregar(true);
      this.avisos.sucesso(favorito ? 'Atalho fixado no início.' : 'Atalho removido do início.');
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  pendencias(): Promise<Pendencia[]> {
    return firstValueFrom(this.http.get<Pendencia[]>(`${API}/inicio/pendencias`));
  }
}
