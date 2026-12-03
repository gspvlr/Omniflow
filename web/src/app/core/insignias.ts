import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { NomeIcone } from '../shared/icone';
import { API } from './auth';

export type Raridade = 'comum' | 'rara' | 'epica' | 'lendaria';

export interface Insignia {
  chave: string;
  nome: string;
  raridade: Raridade;
  revelacao: 'v' | 'p' | 's';
  regra: string | null;
  porque: string | null;
  pista: string | null;
  icone: NomeIcone;
  niveis: number[] | null;
  unidade: string | null;
  valor: number | null;
  alvo: number;
  nivel: number;
  conquistada: boolean;
  concedidaEm: string | null;
  nova: boolean;
}

export const RARIDADES: Record<Raridade, string> = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária' };
export const NIVEIS = ['', 'Bronze', 'Prata', 'Ouro'];

@Injectable({ providedIn: 'root' })
export class InsigniasService {
  private readonly http = inject(HttpClient);
  readonly lista = signal<Insignia[]>([]);
  readonly carregada = signal(false);
  readonly conquistadas = computed(() => this.lista().filter(i => i.conquistada).sort((a, b) => (b.concedidaEm ?? '').localeCompare(a.concedidaEm ?? '')));
  readonly novas = computed(() => this.conquistadas().filter(i => i.nova));

  async carregar(): Promise<void> {
    this.lista.set(await firstValueFrom(this.http.get<Insignia[]>(`${API}/insignias/minhas`)));
    this.carregada.set(true);
  }

  async marcarVistas(): Promise<void> {
    if (!this.novas().length) return;
    this.lista.update(l => l.map(i => ({ ...i, nova: false })));
    await firstValueFrom(this.http.post(`${API}/insignias/minhas/vistas`, null)).catch(() => {});
  }
}
