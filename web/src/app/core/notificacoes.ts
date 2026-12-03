import { HttpClient } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from './auth';

export interface Notificacao {
  id: number;
  titulo: string;
  mensagem: string;
  link: string | null;
  lida: boolean;
  dataCriacao: string;
}

@Injectable({ providedIn: 'root' })
export class NotificacoesService {
  private readonly http = inject(HttpClient);
  readonly lista = signal<Notificacao[]>([]);
  readonly pendentes = computed(() => this.lista().filter(n => !n.lida).length);
  private relogio = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.relogio));
  }

  acompanhar(): void {
    if (this.relogio) return;
    this.carregar();
    this.relogio = window.setInterval(() => this.carregar(), 60_000);
  }

  async carregar(): Promise<void> {
    this.lista.set(await firstValueFrom(this.http.get<Notificacao[]>(`${API}/notificacoes`)).catch(() => this.lista()));
  }

  async marcarLida(n: Notificacao): Promise<void> {
    if (n.lida) return;
    this.lista.update(l => l.map(x => (x.id === n.id ? { ...x, lida: true } : x)));
    await firstValueFrom(this.http.post(`${API}/notificacoes/${n.id}/lida`, null)).catch(() => {});
  }

  async marcarTodas(): Promise<void> {
    this.lista.update(l => l.map(x => ({ ...x, lida: true })));
    await firstValueFrom(this.http.post(`${API}/notificacoes/lidas`, null)).catch(() => {});
  }
}
