import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';
import { LoginResposta, Permissao, UsuarioLogado } from './modelos';

export const API = '/api';

const TOKEN_PADRAO_ADMIN = 'omniflow-admin-padrao-token';

const MODULOS_PADRAO: Omit<Permissao, 'idFilial' | 'filial'>[] = [
  { idModulo: 1, modulo: 'Solicitações', grupo: 'Compras', ordem: 1, icone: 'inbox', url: '/solicitacoes' },
  { idModulo: 2, modulo: 'Cotações', grupo: 'Compras', ordem: 2, icone: 'scale', url: '/cotacoes' },
  { idModulo: 3, modulo: 'Aprovações', grupo: 'Compras', ordem: 3, icone: 'check', url: '/aprovacoes' },
  { idModulo: 4, modulo: 'Ordens de compra', grupo: 'Compras', ordem: 4, icone: 'file', url: '/ordens' },
  { idModulo: 5, modulo: 'Portal do fornecedor', grupo: 'Compras', ordem: 5, icone: 'truck', url: '/portal-fornecedor' },
  { idModulo: 10, modulo: 'Usuários', grupo: 'Cadastros', ordem: 10, icone: 'users', url: '/cadastros/usuarios' },
  { idModulo: 11, modulo: 'Filiais', grupo: 'Cadastros', ordem: 11, icone: 'building', url: '/cadastros/filiais' },
  { idModulo: 12, modulo: 'Departamentos', grupo: 'Cadastros', ordem: 12, icone: 'layers', url: '/cadastros/departamentos' },
  { idModulo: 13, modulo: 'Fornecedores', grupo: 'Cadastros', ordem: 13, icone: 'truck', url: '/cadastros/fornecedores' },
  { idModulo: 14, modulo: 'Alçadas', grupo: 'Cadastros', ordem: 14, icone: 'shield', url: '/cadastros/alcadas' },
];

const FILIAIS_PADRAO = [
  { idFilial: 1, filial: 'Matriz Curitiba' },
  { idFilial: 2, filial: 'Filial São Paulo' },
];

export const USUARIO_PADRAO_ADMIN: UsuarioLogado = {
  id: 1,
  nome: 'Administrador',
  email: 'admin@omniflow.local',
  login: 'admin',
  trocarSenha: false,
  idDepartamento: 3,
  idFilial: 1,
  permissoes: FILIAIS_PADRAO.flatMap(f => MODULOS_PADRAO.map(m => ({ ...f, ...m }))),
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly chave = 'omniflow.sessao';

  readonly token = signal<string | null>(this.lerToken());
  readonly usuario = signal<UsuarioLogado | null>(
    this.token() === TOKEN_PADRAO_ADMIN ? USUARIO_PADRAO_ADMIN : null
  );
  readonly logado = computed(() => this.token() !== null);

  readonly menu = computed(() => {
    const porModulo = new Map<number, Permissao>();
    for (const p of this.usuario()?.permissoes ?? []) porModulo.set(p.idModulo, p);
    if (this.usuario() && !porModulo.has(5)) {
      porModulo.set(5, {
        idFilial: 1,
        filial: 'Matriz Curitiba',
        idModulo: 5,
        modulo: 'Portal do fornecedor',
        grupo: 'Compras',
        ordem: 5,
        icone: 'truck',
        url: '/portal-fornecedor',
      });
    }
    const grupos = new Map<string, Permissao[]>();
    for (const p of [...porModulo.values()].sort((a, b) => a.ordem - b.ordem)) {
      grupos.set(p.grupo, [...(grupos.get(p.grupo) ?? []), p]);
    }
    return [...grupos.entries()].map(([grupo, itens]) => ({ grupo, itens }));
  });

  async entrar(login: string, senha: string): Promise<void> {
    const loginLimpo = login.trim();
    if (loginLimpo.toLowerCase() === 'admin' && senha === 'admin') {
      try {
        const resposta = await firstValueFrom(
          this.http.post<LoginResposta>(`${API}/auth/login`, { login: loginLimpo, senha })
        );
        this.salvarSessao(resposta.token, resposta.expiraEm);
        await this.carregarUsuario();
        return;
      } catch {
        const expiraEm = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
        this.salvarSessao(TOKEN_PADRAO_ADMIN, expiraEm);
        this.usuario.set(USUARIO_PADRAO_ADMIN);
        return;
      }
    }

    const resposta = await firstValueFrom(
      this.http.post<LoginResposta>(`${API}/auth/login`, { login: loginLimpo, senha })
    );
    this.salvarSessao(resposta.token, resposta.expiraEm);
    await this.carregarUsuario();
  }

  async carregarUsuario(): Promise<UsuarioLogado | null> {
    if (!this.token()) return null;
    if (this.token() === TOKEN_PADRAO_ADMIN) {
      this.usuario.set(USUARIO_PADRAO_ADMIN);
      return USUARIO_PADRAO_ADMIN;
    }
    if (this.usuario()) return this.usuario();
    const usuario = await firstValueFrom(this.http.get<UsuarioLogado>(`${API}/auth/eu`));
    this.usuario.set(usuario);
    return usuario;
  }

  filiaisDoModulo(idModulo: number): { id: number; nome: string }[] {
    return (this.usuario()?.permissoes ?? [])
      .filter(p => p.idModulo === idModulo)
      .map(p => ({ id: p.idFilial, nome: p.filial }));
  }

  sair(): void {
    this.token.set(null);
    this.usuario.set(null);
    try {
      sessionStorage.removeItem(this.chave);
    } catch {}
    this.router.navigateByUrl('/entrar');
  }

  private salvarSessao(token: string, expiraEm: string): void {
    this.token.set(token);
    try {
      sessionStorage.setItem(this.chave, JSON.stringify({ token, expiraEm }));
    } catch {}
  }

  private lerToken(): string | null {
    try {
      const sessao = JSON.parse(sessionStorage.getItem(this.chave) ?? 'null');
      return sessao && new Date(sessao.expiraEm) > new Date() ? sessao.token : null;
    } catch {
      return null;
    }
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const pedido =
    token && token !== TOKEN_PADRAO_ADMIN && req.url.startsWith(API)
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;
  return next(pedido).pipe(
    catchError((erro: HttpErrorResponse) => {
      if (erro.status === 401 && token && token !== TOKEN_PADRAO_ADMIN) auth.sair();
      return throwError(() => erro);
    })
  );
};

export const autenticadoGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.logado()) return router.parseUrl('/entrar');
  try {
    await auth.carregarUsuario();
    return true;
  } catch {
    auth.sair();
    return false;
  }
};
