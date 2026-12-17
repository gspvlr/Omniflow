import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, throwError, timeout } from 'rxjs';
import { AvisosService } from './avisos';
import { LoginResposta, Permissao, UsuarioLogado } from './modelos';

export const API = '/api';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly chave = 'omniflow.sessao';

  readonly token = signal<string | null>(this.lerToken());
  readonly usuario = signal<UsuarioLogado | null>(null);
  readonly logado = computed(() => this.token() !== null);

  readonly menu = computed(() => {
    const porModulo = new Map<number, Permissao>();
    for (const p of this.usuario()?.permissoes ?? []) if (p.menu !== false) porModulo.set(p.idModulo, p);
    const solicitacoes = porModulo.get(1);
    if (solicitacoes) porModulo.set(-1, { ...solicitacoes, idModulo: -1, modulo: 'Nova solicitação', icone: 'mais', url: '/solicitacoes/nova', ordem: solicitacoes.ordem + 0.5 });
    const usuarios = porModulo.get(10);
    if (usuarios) porModulo.set(-2, { ...usuarios, idModulo: -2, modulo: 'Permissões', icone: 'key', url: '/cadastros/permissoes', ordem: usuarios.ordem + 0.5 });
    const grupos = new Map<string, Permissao[]>();
    for (const p of [...porModulo.values()].sort((a, b) => a.ordem - b.ordem)) {
      grupos.set(p.grupo, [...(grupos.get(p.grupo) ?? []), p]);
    }
    return [...grupos.entries()].map(([grupo, itens]) => ({ grupo, itens }));
  });

  temFuncao(id: number): boolean {
    return (this.usuario()?.funcoes ?? []).includes(id);
  }

  async entrar(login: string, senha: string): Promise<void> {
    const resposta = await firstValueFrom(this.http.post<LoginResposta>(`${API}/auth/login`, { login, senha }));
    this.token.set(resposta.token);
    try {
      sessionStorage.setItem(this.chave, JSON.stringify({ token: resposta.token, expiraEm: resposta.expiraEm }));
    } catch {}
    await this.carregarUsuario();
  }

  async carregarUsuario(): Promise<UsuarioLogado | null> {
    if (!this.token()) return null;
    if (this.usuario()) return this.usuario();
    const usuario = await firstValueFrom(this.http.get<UsuarioLogado>(`${API}/auth/eu`));
    this.usuario.set(usuario);
    return usuario;
  }

  esqueciSenha(identificacao: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/auth/esqueci-senha`, { identificacao }));
  }

  validarLinkSenha(token: string): Promise<{ nome: string; finalidade: 'D' | 'R' }> {
    return firstValueFrom(this.http.get<{ nome: string; finalidade: 'D' | 'R' }>(`${API}/auth/definir-senha/${token}`));
  }

  definirSenha(token: string, novaSenha: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/auth/definir-senha`, { token, novaSenha }));
  }

  async trocarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
    const resposta = await firstValueFrom(this.http.post<LoginResposta>(`${API}/auth/trocar-senha`, { senhaAtual, novaSenha }));
    this.token.set(resposta.token);
    try {
      sessionStorage.setItem(this.chave, JSON.stringify({ token: resposta.token, expiraEm: resposta.expiraEm }));
    } catch {}
    this.usuario.update(u => (u ? { ...u, trocarSenha: false } : u));
  }

  filiaisDoModulo(idModulo: number): { id: number; nome: string }[] {
    return (this.usuario()?.permissoes ?? [])
      .filter(p => p.idModulo === idModulo)
      .map(p => ({ id: p.idFilial, nome: p.filial }));
  }

  sair(notificarServidor = true): void {
    const token = this.token();
    if (notificarServidor && token) {
      this.http.post(`${API}/auth/sair`, {}, { headers: { Authorization: `Bearer ${token}` } }).subscribe({ error: () => {} });
    }
    this.token.set(null);
    this.usuario.set(null);
    try {
      sessionStorage.removeItem(this.chave);
    } catch {}
    this.router.navigateByUrl('/entrar');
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
  const avisos = inject(AvisosService);
  const token = auth.token();
  const pedido = token && req.url.startsWith(API) ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(pedido).pipe(
    timeout(30000),
    catchError((erro: HttpErrorResponse) => {
      if (erro.status === 401 && token) {
        avisos.info('Sua sessão expirou. Entre de novo para continuar.');
        auth.sair(false);
      }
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
    auth.sair(false);
    return false;
  }
};
