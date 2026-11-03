import { Routes } from '@angular/router';
import { autenticadoGuard } from './core/auth';

export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./paginas/entrar/entrar').then(m => m.Entrar) },
  { path: 'definir-senha/:token', loadComponent: () => import('./paginas/definir-senha/definir-senha').then(m => m.DefinirSenha) },
  {
    path: '',
    canActivate: [autenticadoGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'solicitacoes' },
      { path: 'solicitacoes', loadComponent: () => import('./paginas/solicitacoes/solicitacoes').then(m => m.Solicitacoes) },
      { path: 'cadastros/usuarios', loadComponent: () => import('./paginas/usuarios/usuarios').then(m => m.Usuarios) },
      { path: '**', loadComponent: () => import('./paginas/em-construcao').then(m => m.EmConstrucao) },
    ],
  },
];
