import { Component, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService, mensagemDeErro } from '../../core/avisos';
import { Carregando } from '../../shared/carregando';
import { ForcaSenha, senhaForte } from '../../shared/forca-senha';
import { Marca } from '../../shared/marca';

@Component({
  selector: 'of-definir-senha',
  imports: [Marca, Carregando, ForcaSenha],
  template: `
    <main class="dfs">
      <section class="dfs-cartao vidro surgir">
        <of-marca [altura]="40" />
        @if (carregando()) {
          <of-carregando texto="Conferindo o link…" />
        } @else if (erro()) {
          <p class="dfs-erro">{{ erro() }}</p>
          <button type="button" class="btn btn-primario" (click)="irParaLogin()">Ir para o login</button>
        } @else {
          <div class="dfs-titulo">
            <h1>{{ finalidade() === 'D' ? 'Boas-vindas, ' + nome() + '!' : 'Nova senha, ' + nome() }}</h1>
            <p>{{ finalidade() === 'D' ? 'Crie sua senha para acessar o Omniflow.' : 'Escolha uma senha nova para sua conta.' }}</p>
          </div>
          <form class="dfs-form" (ngSubmit)="salvar()">
            <label class="campo">
              <span>Nova senha</span>
              <input type="password" autocomplete="new-password" [value]="senha()" (input)="senha.set($any($event.target).value)" />
            </label>
            <label class="campo">
              <span>Confirme a senha</span>
              <input type="password" autocomplete="new-password" [value]="confirmacao()" (input)="confirmacao.set($any($event.target).value)" />
            </label>
            <of-forca-senha [senha]="senha()" [confirmacao]="confirmacao()" />
            <button type="submit" class="btn btn-primario dfs-salvar" [disabled]="salvando()">
              {{ salvando() ? 'Salvando…' : 'Salvar senha' }}
            </button>
          </form>
        }
      </section>
    </main>
  `,
  styles: `
    .dfs { min-height: 100dvh; display: grid; place-items: center; padding: 24px 16px; }
    .dfs-cartao { width: min(420px, 100%); padding: 32px 28px; display: flex; flex-direction: column; gap: 18px; box-shadow: var(--sombra); }
    .dfs-titulo h1 { font-size: 20px; font-weight: 600; }
    .dfs-titulo p, .dfs-erro { color: var(--tinta-2); margin-top: 4px; }
    .dfs-form { display: flex; flex-direction: column; gap: 14px; }
    .dfs-salvar { height: 42px; }
  `,
})
export class DefinirSenha implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  readonly token = input.required<string>();
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly nome = signal('');
  protected readonly finalidade = signal<'D' | 'R'>('R');
  protected readonly senha = signal('');
  protected readonly confirmacao = signal('');
  protected readonly salvando = signal(false);

  async ngOnInit(): Promise<void> {
    try {
      const info = await this.auth.validarLinkSenha(this.token());
      this.nome.set(info.nome);
      this.finalidade.set(info.finalidade);
    } catch (erro) {
      this.erro.set(mensagemDeErro(erro));
    } finally {
      this.carregando.set(false);
    }
  }

  protected async salvar(): Promise<void> {
    if (!senhaForte(this.senha()) || this.senha() !== this.confirmacao()) {
      this.avisos.info('A senha precisa cumprir todos os itens da lista.');
      return;
    }
    this.salvando.set(true);
    try {
      await this.auth.definirSenha(this.token(), this.senha());
      this.avisos.sucesso('Senha salva. Entre com ela agora.');
      await this.router.navigateByUrl('/entrar');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }

  protected irParaLogin(): void {
    this.router.navigateByUrl('/entrar');
  }
}
