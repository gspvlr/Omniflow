import { Routes } from '@angular/router';
import { autenticadoGuard } from './core/auth';

export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./paginas/acesso/entrar').then(m => m.Entrar) },
  { path: 'esqueci-senha', loadComponent: () => import('./paginas/acesso/esqueci-senha').then(m => m.EsqueciSenha) },
  { path: 'alterar-senha', loadComponent: () => import('./paginas/acesso/alterar-senha-acesso').then(m => m.AlterarSenhaAcesso) },
  { path: 'definir-senha/:token', loadComponent: () => import('./paginas/acesso/redefinir-senha').then(m => m.RedefinirSenha) },
  {
    path: '',
    canActivate: [autenticadoGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'solicitacoes' },
      { path: 'solicitacoes', loadComponent: () => import('./paginas/solicitacoes/solicitacoes').then(m => m.Solicitacoes) },
      { path: 'cadastros/usuarios', loadComponent: () => import('./paginas/usuarios/usuarios').then(m => m.Usuarios) },
      { path: 'lab/avisos', loadComponent: () => import('./paginas/lab/lab-avisos').then(m => m.LabAvisos) },
      { path: '**', loadComponent: () => import('./paginas/em-construcao').then(m => m.EmConstrucao) },
    ],
  },
];
