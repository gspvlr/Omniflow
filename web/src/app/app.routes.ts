import { Routes } from '@angular/router';
import { autenticadoGuard } from './core/auth';

export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./paginas/entrar/entrar').then(m => m.Entrar) },
  { path: 'publico/oc', loadComponent: () => import('./features/portal-fornecedor/portal-fornecedor.component').then(m => m.PortalFornecedorComponent) },
  { path: 'publico/oc/:token', loadComponent: () => import('./features/portal-fornecedor/portal-fornecedor.component').then(m => m.PortalFornecedorComponent) },
  {
    path: '',
    canActivate: [autenticadoGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'solicitacoes' },
      { path: 'solicitacoes', loadComponent: () => import('./paginas/solicitacoes/solicitacoes').then(m => m.Solicitacoes) },
      { path: 'cotacoes', loadComponent: () => import('./features/cotacao/fila-cotacao.component').then(m => m.FilaCotacaoComponent) },
      { path: 'fila-cotacao', loadComponent: () => import('./features/cotacao/fila-cotacao.component').then(m => m.FilaCotacaoComponent) },
      { path: 'ordens', loadComponent: () => import('./features/ordens/ordens-compra.component').then(m => m.OrdensCompraComponent) },
      { path: 'ordens/:id', loadComponent: () => import('./features/ordens/ordens-compra.component').then(m => m.OrdensCompraComponent) },
      { path: 'portal-fornecedor', loadComponent: () => import('./features/portal-fornecedor/portal-fornecedor.component').then(m => m.PortalFornecedorComponent) },
      { path: 'portal-fornecedor/:token', loadComponent: () => import('./features/portal-fornecedor/portal-fornecedor.component').then(m => m.PortalFornecedorComponent) },
      { path: 'fornecedor', redirectTo: 'portal-fornecedor', pathMatch: 'full' },
      { path: 'fornecedores', redirectTo: 'portal-fornecedor', pathMatch: 'full' },
      { path: 'cadastros/fornecedores', redirectTo: 'portal-fornecedor', pathMatch: 'full' },
      { path: '**', loadComponent: () => import('./paginas/em-construcao').then(m => m.EmConstrucao) },
    ],
  },
];
