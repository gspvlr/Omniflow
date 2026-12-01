import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Pessoa } from '../shared/busca-pessoa';
import { API } from './auth';
import { PessoaOpcao } from './modelos';

export function comoPessoa(p: PessoaOpcao): Pessoa {
  return { id: p.id, nome: p.nome, detalhe: [p.login, p.cargo].filter(Boolean).join(' · ') };
}

@Injectable({ providedIn: 'root' })
export class PessoasService {
  private readonly http = inject(HttpClient);
  private lista?: Promise<PessoaOpcao[]>;

  listar(): Promise<PessoaOpcao[]> {
    this.lista ??= firstValueFrom(this.http.get<PessoaOpcao[]>(`${API}/geral/usuarios`)).catch(erro => {
      this.lista = undefined;
      throw erro;
    });
    return this.lista;
  }
}
