import { Routes } from '@angular/router';
import { autenticadoGuard } from './core/auth';
import { abrirNovaSolicitacao } from './paginas/solicitacoes/abrir-nova';

export const routes: Routes = [
  { path: 'entrar', loadComponent: () => import('./paginas/acesso/entrar').then(m => m.Entrar) },
  { path: 'esqueci-senha', loadComponent: () => import('./paginas/acesso/esqueci-senha').then(m => m.EsqueciSenha) },
  { path: 'alterar-senha', loadComponent: () => import('./paginas/acesso/alterar-senha-acesso').then(m => m.AlterarSenhaAcesso) },
  { path: 'definir-senha/:token', loadComponent: () => import('./paginas/acesso/redefinir-senha').then(m => m.RedefinirSenha) },
  { path: 'fornecedor/:token', loadComponent: () => import('./features/portal-fornecedor/portal-fornecedor.component').then(m => m.PortalFornecedorComponent) },
  {
    path: '',
    canActivate: [autenticadoGuard],
    loadComponent: () => import('./layout/shell').then(m => m.Shell),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./paginas/inicio/inicio').then(m => m.Inicio) },
      { path: 'painel', loadComponent: () => import('./paginas/painel/painel').then(m => m.PainelCompras) },
      { path: 'solicitacoes/nova', canActivate: [abrirNovaSolicitacao], children: [] },
      { path: 'solicitacoes', loadComponent: () => import('./paginas/solicitacoes/solicitacoes').then(m => m.Solicitacoes) },
      { path: 'cotacoes', loadComponent: () => import('./features/cotacao/fila-cotacao.component').then(m => m.FilaCotacaoComponent) },
      { path: 'cotacoes/:sc', loadComponent: () => import('./features/cotacao/fila-cotacao.component').then(m => m.FilaCotacaoComponent) },
      { path: 'aprovacoes', loadComponent: () => import('./paginas/aprovacoes/aprovacoes').then(m => m.Aprovacoes) },
      { path: 'aprovacoes/:sc', loadComponent: () => import('./paginas/aprovacoes/aprovacoes').then(m => m.Aprovacoes) },
      { path: 'ordens', loadComponent: () => import('./features/ordens/ordens-compra.component').then(m => m.OrdensCompraComponent) },
      { path: 'ordens/:id', loadComponent: () => import('./features/ordens/ordens-compra.component').then(m => m.OrdensCompraComponent) },
      { path: 'cadastros/usuarios', loadComponent: () => import('./paginas/usuarios/usuarios').then(m => m.Usuarios) },
      { path: 'cadastros/filiais', loadComponent: () => import('./paginas/filiais/filiais').then(m => m.Filiais) },
      { path: 'cadastros/departamentos', loadComponent: () => import('./paginas/departamentos/departamentos').then(m => m.Departamentos) },
      { path: 'cadastros/fornecedores', loadComponent: () => import('./paginas/fornecedores/fornecedores').then(m => m.Fornecedores) },
      { path: 'cadastros/permissoes', loadComponent: () => import('./paginas/permissoes/permissoes').then(m => m.Permissoes) },
      { path: 'minhas-conquistas', loadComponent: () => import('./paginas/insignias/minhas-conquistas').then(m => m.MinhasConquistas) },
      { path: 'configuracoes/insignias', loadComponent: () => import('./paginas/insignias/insignias-config').then(m => m.InsigniasConfig) },
      { path: 'organograma', loadComponent: () => import('./paginas/organograma/organograma').then(m => m.OrganogramaPagina) },
      { path: 'cadastros/alcadas', loadComponent: () => import('./paginas/alcadas/alcadas').then(m => m.Alcadas) },
      { path: 'lab/carregamento', loadComponent: () => import('./paginas/lab/lab-carregamento').then(m => m.LabCarregamento) },
      { path: 'lab/avisos', loadComponent: () => import('./paginas/lab/lab-avisos').then(m => m.LabAvisos) },
      { path: '**', loadComponent: () => import('./paginas/em-construcao').then(m => m.EmConstrucao) },
    ],
  },
];
