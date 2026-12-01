import { HttpClient } from '@angular/common/http';
import { effect, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Pessoa } from '../shared/busca-pessoa';
import { API, AuthService } from './auth';
import { PessoaOpcao } from './modelos';

export function comoPessoa(p: PessoaOpcao): Pessoa {
  return { id: p.id, nome: p.nome, detalhe: [p.login, p.cargo].filter(Boolean).join(' · ') };
}

@Injectable({ providedIn: 'root' })
export class PessoasService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private lista?: Promise<PessoaOpcao[]>;
  private usuarioAtual: number | null = null;

  constructor() {
    effect(() => {
      const id = this.auth.usuario()?.id ?? null;
      if (id !== this.usuarioAtual) {
        this.usuarioAtual = id;
        this.lista = undefined;
      }
    });
  }

  listar(): Promise<PessoaOpcao[]> {
    this.lista ??= firstValueFrom(this.http.get<PessoaOpcao[]>(`${API}/geral/usuarios`)).catch(erro => {
      this.lista = undefined;
      throw erro;
    });
    return this.lista;
  }
}
