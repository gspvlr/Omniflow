import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, inject, Injectable } from '@angular/core';
import { AvisosService, mensagemDeErro } from './avisos';

@Injectable()
export class ErroGlobal implements ErrorHandler {
  private readonly avisos = inject(AvisosService);

  handleError(erro: unknown): void {
    const causa = (erro as { rejection?: unknown })?.rejection ?? erro;
    if ((causa as Error)?.name === 'AbortError') return;
    console.error(causa);
    if (causa instanceof HttpErrorResponse && causa.status === 401) return;
    const texto = mensagemDeErro(causa);
    this.avisos.erro(texto === 'Não foi possível concluir a ação.' ? 'Algo deu errado nesta tela. Se continuar, recarregue a página (F5).' : texto);
  }
}
