import { Routes } from '@angular/router';
import { autenticadoGuard } from './core/auth';

export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./paginas/entrar/entrar').then(m => m.Entrar) },
  {
    path: '',
    canActivate: [autenticadoGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'solicitacoes' },
      { path: 'solicitacoes', loadComponent: () => import('./paginas/solicitacoes/solicitacoes').then(m => m.Solicitacoes) },
      { path: '**', loadComponent: () => import('./paginas/em-construcao').then(m => m.EmConstrucao) },
    ],
  },
];
