import { HttpClient } from '@angular/common/http';
import { effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API, AuthService } from './auth';
import { PreferenciasService } from './preferencias';

export const CAPAS = [
  { slug: 'omniflow', nome: 'Omniflow' }, { slug: 'grafite', nome: 'Rotas' }, { slug: 'menta', nome: 'Menta' },
  { slug: 'lavanda', nome: 'Lavanda' }, { slug: 'ciano', nome: 'Ciano' }, { slug: 'neutra', nome: 'Estoque' },
];
export const CAPA_PADRAO = 'omniflow';
const CHAVE_CAPA = 'perfil.capa';

export function urlCapa(slug: string | null | undefined): string {
  return `/capas/${CAPAS.some(c => c.slug === slug) ? slug : CAPA_PADRAO}.webp`;
}

export interface Perfil {
  id: number;
  nome: string;
  login: string;
  email: string;
  telefone: string | null;
  celular: string | null;
  cargo: string | null;
  matricula: string | null;
  departamento: string | null;
  filial: string | null;
  gestor: string | null;
  dataAdmissao: string | null;
  ultimoAcesso: string | null;
  dataCriacao: string;
  foto: string | null;
}

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly preferencias = inject(PreferenciasService);
  readonly perfil = signal<Perfil | null>(null);
  readonly capa = signal(CAPA_PADRAO);

  constructor() {
    effect(() => {
      const id = this.auth.usuario()?.id ?? null;
      if (this.perfil()?.id !== id) this.perfil.set(null);
    });
  }

  async carregarCapa(): Promise<void> {
    const v = await this.preferencias.ler(CHAVE_CAPA);
    this.capa.set(CAPAS.some(c => c.slug === v) ? v! : CAPA_PADRAO);
  }

  salvarCapa(slug: string): void {
    this.capa.set(slug);
    this.preferencias.gravar(CHAVE_CAPA, slug);
  }

  async carregar(): Promise<Perfil> {
    const perfil = await firstValueFrom(this.http.get<Perfil>(`${API}/perfil`));
    this.perfil.set(perfil);
    return perfil;
  }

  async salvarFoto(foto: string | null): Promise<void> {
    await firstValueFrom(this.http.put(`${API}/perfil/foto`, { foto }));
    this.perfil.update(p => (p ? { ...p, foto } : p));
    this.auth.usuario.update(u => (u ? { ...u, foto } : u));
  }

  async salvarContato(telefone: string | null, celular: string | null): Promise<void> {
    await firstValueFrom(this.http.put(`${API}/perfil/contato`, { telefone, celular }));
    this.perfil.update(p => (p ? { ...p, telefone, celular } : p));
  }
}
