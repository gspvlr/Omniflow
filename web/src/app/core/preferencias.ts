import { HttpClient } from '@angular/common/http';
import { effect, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API, AuthService } from './auth';
import { AvisosService } from './avisos';

@Injectable({ providedIn: 'root' })
export class PreferenciasService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly cache = new Map<string, Promise<string | null>>();
  private readonly esperas = new Map<string, ReturnType<typeof setTimeout>>();
  private usuarioAtual: number | null = null;

  constructor() {
    effect(() => {
      const id = this.auth.usuario()?.id ?? null;
      if (id !== this.usuarioAtual) {
        this.usuarioAtual = id;
        for (const espera of this.esperas.values()) clearTimeout(espera);
        this.esperas.clear();
        this.cache.clear();
      }
    });
  }

  ler(chave: string): Promise<string | null> {
    const local = `${this.auth.usuario()?.id ?? 0}:${chave}`;
    if (!this.cache.has(local)) {
      this.cache.set(local, firstValueFrom(this.http.get<{ valor: string | null }>(`${API}/preferencias/${chave}`))
        .then(r => r.valor)
        .catch(() => null));
    }
    return this.cache.get(local)!;
  }

  async lerJson<T>(chave: string): Promise<T | null> {
    const valor = await this.ler(chave);
    try {
      return valor ? (JSON.parse(valor) as T) : null;
    } catch {
      return null;
    }
  }

  gravar(chave: string, valor: unknown): void {
    const texto = valor === null || valor === undefined ? null : typeof valor === 'string' ? valor : JSON.stringify(valor);
    this.cache.set(`${this.auth.usuario()?.id ?? 0}:${chave}`, Promise.resolve(texto));
    clearTimeout(this.esperas.get(chave));
    this.esperas.set(chave, setTimeout(() => {
      this.esperas.delete(chave);
      if (!this.auth.logado()) return;
      firstValueFrom(this.http.put(`${API}/preferencias/${chave}`, { valor: texto })).catch(erro => this.avisos.erro(erro));
    }, 500));
  }
}
