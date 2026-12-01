import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { NomeIcone } from '../../shared/icone';

export type TipoTarefa = 'ligar' | 'email' | 'reuniao' | 'cobrar' | 'outro';

export interface Tarefa {
  id: number;
  titulo: string;
  descricao: string | null;
  tipo: TipoTarefa;
  prazo: string | null;
  idResponsavel: number;
  responsavel: string;
  idCriador: number;
  criador: string;
  idSolicitacao: number | null;
  numeroSolicitacao: number | null;
  tituloSolicitacao: string | null;
  concluidaEm: string | null;
  criadaEm: string;
}

export interface TarefaDados {
  titulo: string;
  descricao: string | null;
  tipo: TipoTarefa;
  prazo: string | null;
  idResponsavel: number | null;
  idSolicitacao: number | null;
}

export const TIPOS: { id: TipoTarefa; rotulo: string; icone: NomeIcone }[] = [
  { id: 'ligar', rotulo: 'Ligar', icone: 'telefone' },
  { id: 'email', rotulo: 'E-mail', icone: 'email' },
  { id: 'reuniao', rotulo: 'Reunião', icone: 'usuarios' },
  { id: 'cobrar', rotulo: 'Cobrar fornecedor', icone: 'caminhao' },
  { id: 'outro', rotulo: 'Outro', icone: 'check' },
];

export const TIPO = new Map(TIPOS.map(t => [t.id, t]));

export function diaDe(data: Date): string {
  return data.toLocaleDateString('sv-SE');
}

export function diaDoPrazo(t: Tarefa): string | null {
  return t.prazo ? diaDe(new Date(t.prazo)) : null;
}

export function atrasada(t: Tarefa): boolean {
  const dia = diaDoPrazo(t);
  return !t.concluidaEm && !!dia && dia < diaDe(new Date());
}

@Injectable({ providedIn: 'root' })
export class TarefasService {
  private readonly http = inject(HttpClient);
  readonly lista = signal<Tarefa[]>([]);
  readonly equipe = signal<{ id: number; nome: string }[]>([]);
  readonly carregando = signal(false);
  private equipeAtual = false;

  async carregar(equipe = this.equipeAtual): Promise<void> {
    this.equipeAtual = equipe;
    this.carregando.set(true);
    try {
      const [lista, pessoas] = await Promise.all([
        firstValueFrom(this.http.get<Tarefa[]>(`${API}/tarefas`, { params: { equipe } })),
        firstValueFrom(this.http.get<{ id: number; nome: string }[]>(`${API}/tarefas/equipe`)),
      ]);
      if (equipe === this.equipeAtual) this.lista.set(lista);
      this.equipe.set(pessoas);
    } finally {
      this.carregando.set(false);
    }
  }

  async salvar(id: number | null, dados: TarefaDados): Promise<void> {
    if (id) await firstValueFrom(this.http.put(`${API}/tarefas/${id}`, dados));
    else await firstValueFrom(this.http.post(`${API}/tarefas`, dados));
    await this.carregar();
  }

  async concluir(t: Tarefa, concluida: boolean): Promise<void> {
    this.lista.update(l => l.map(x => (x.id === t.id ? { ...x, concluidaEm: concluida ? new Date().toISOString() : null } : x)));
    try {
      await firstValueFrom(this.http.put(`${API}/tarefas/${t.id}/concluida`, { concluida }));
    } catch (erro) {
      this.lista.update(l => l.map(x => (x.id === t.id ? t : x)));
      throw erro;
    }
  }

  async excluir(id: number): Promise<void> {
    await firstValueFrom(this.http.delete(`${API}/tarefas/${id}`));
    this.lista.update(l => l.filter(x => x.id !== id));
  }
}
