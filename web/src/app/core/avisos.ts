import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';

export type TipoAviso = 'sucesso' | 'erro' | 'info';

export interface Aviso {
  id: number;
  tipo: TipoAviso;
  texto: string;
  duracao: number;
}

const duracoes: Record<TipoAviso, number> = { sucesso: 3500, info: 4500, erro: 7000 };

@Injectable({ providedIn: 'root' })
export class AvisosService {
  private proximo = 1;
  readonly lista = signal<Aviso[]>([]);

  sucesso(texto: string): void {
    this.mostrar('sucesso', texto);
  }

  info(texto: string): void {
    this.mostrar('info', texto);
  }

  erro(erro: unknown): void {
    this.mostrar('erro', mensagemDeErro(erro));
  }

  fechar(id: number): void {
    this.lista.update(lista => lista.filter(a => a.id !== id));
  }

  private mostrar(tipo: TipoAviso, texto: string): void {
    const aviso: Aviso = { id: this.proximo++, tipo, texto, duracao: duracoes[tipo] };
    this.lista.update(lista => [...lista.slice(-2), aviso]);
    setTimeout(() => this.fechar(aviso.id), aviso.duracao);
  }
}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof HttpErrorResponse) {
    if (erro.status === 0) return 'Sem conexão com o servidor. Confira se a API está no ar.';
    const corpo = erro.error;
    if (corpo?.erros) return 'Confira os campos destacados.';
    if (corpo?.detail) return corpo.detail;
    if (corpo?.title) return corpo.title;
  }
  if (typeof erro === 'string') return erro;
  return 'Não foi possível concluir a ação.';
}

export function errosPorCampo(erro: unknown): Record<string, string> {
  if (!(erro instanceof HttpErrorResponse) || !erro.error?.erros) return {};
  const resultado: Record<string, string> = {};
  for (const [campo, mensagens] of Object.entries<string[]>(erro.error.erros)) {
    const chave = campo
      .replace(/^Dados\./, '')
      .replace(/\[(\d+)\]/g, '.$1')
      .split('.')
      .map(parte => parte.charAt(0).toLowerCase() + parte.slice(1))
      .join('.');
    resultado[chave] = mensagens[0];
  }
  return resultado;
}
