import { inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const novaSolicitacaoAberta = signal(false);

export const abrirNovaSolicitacao: CanActivateFn = () => {
  novaSolicitacaoAberta.set(true);
  const router = inject(Router);
  return router.navigated ? false : router.parseUrl('/solicitacoes');
};
