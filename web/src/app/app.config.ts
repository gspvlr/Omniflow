import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, ErrorHandler, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { ActivatedRouteSnapshot, provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { authInterceptor } from './core/auth';
import { progressoInterceptor } from './core/progresso';
import { ErroGlobal } from './core/erro-global';
import { routes } from './app.routes';

registerLocaleData(localePt);

const telasAcesso = ['entrar', 'esqueci-senha', 'alterar-senha', 'definir-senha/:token'];

function ehAcesso(rota: ActivatedRouteSnapshot): boolean {
  let atual = rota;
  while (atual.firstChild) atual = atual.firstChild;
  return telasAcesso.includes(atual.routeConfig?.path ?? '');
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions({
      skipInitialTransition: true,
      onViewTransitionCreated: ({ transition, from, to }) => {
        transition.ready.catch(() => {});
        transition.finished.catch(() => {});
        transition.updateCallbackDone.catch(() => {});
        if (!ehAcesso(from) && !ehAcesso(to)) transition.skipTransition();
      },
    })),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, progressoInterceptor])),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: ErrorHandler, useClass: ErroGlobal },
  ],
};
