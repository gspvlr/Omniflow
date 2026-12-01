import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { ForcaSenha, senhaForte } from '../../shared/forca-senha';
import { Icone } from '../../shared/icone';
import { Marca } from '../../shared/marca';
import { CampoAcesso } from './campo-acesso';
import { TelaAcesso } from './tela-acesso';

@Component({
  selector: 'of-alterar-senha-acesso',
  imports: [RouterLink, TelaAcesso, CampoAcesso, Marca, Icone, ForcaSenha],
  template: `
    <of-tela-acesso>
      <section class="acs-cartao acs-surgir">
        <header class="acs-cabecalho">
          <of-marca [altura]="40" />
          <h1 class="acs-titulo">Alterar sua senha</h1>
          <p class="acs-subtitulo">Informe suas credenciais e escolha uma nova senha.</p>
        </header>

        <form class="acs-form" (submit)="$event.preventDefault(); alterar()">
          <of-campo-acesso id="login" rotulo="Login" icone="usuario" placeholder="seu.usuario" autocomplete="username"
            [autofocus]="true" [erro]="tentou() && !login().trim() ? 'Informe o login.' : null" [(valor)]="login" />
          <of-campo-acesso id="atual" rotulo="Senha atual" icone="cadeado" placeholder="••••••••" autocomplete="current-password"
            [senha]="true" [erro]="tentou() && !atual() ? 'Informe a senha atual.' : null" [(valor)]="atual">
            <a acao class="acs-link" routerLink="/esqueci-senha">Não lembro</a>
          </of-campo-acesso>
          <of-campo-acesso id="nova" rotulo="Nova senha" icone="chave" placeholder="••••••••" autocomplete="new-password"
            [senha]="true" [(valor)]="nova" />
          <of-campo-acesso id="confirmacao" rotulo="Confirme a nova senha" icone="chave" placeholder="••••••••" autocomplete="new-password"
            [senha]="true" [(valor)]="confirmacao" />
          <of-forca-senha [senha]="nova()" [confirmacao]="confirmacao()" />
          <button type="submit" class="acs-enviar" [disabled]="salvando()">
            <of-icone nome="check" />
            {{ salvando() ? 'Alterando…' : 'Alterar senha' }}
          </button>
        </form>

        <footer class="acs-rodape">
          <a class="acs-link acs-voltar" routerLink="/entrar"><of-icone nome="voltar" /> Voltar para o login</a>
        </footer>
      </section>
    </of-tela-acesso>
  `,
  styleUrls: ['./acesso.css'],
})
export class AlterarSenhaAcesso {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  protected readonly login = signal('');
  protected readonly atual = signal('');
  protected readonly nova = signal('');
  protected readonly confirmacao = signal('');
  protected readonly tentou = signal(false);
  protected readonly salvando = signal(false);

  async alterar(): Promise<void> {
    this.tentou.set(true);
    if (!this.login().trim() || !this.atual()) return;
    if (!senhaForte(this.nova()) || this.nova() !== this.confirmacao()) {
      this.avisos.info('A nova senha precisa cumprir todos os itens da lista.');
      return;
    }
    this.salvando.set(true);
    try {
      await this.auth.entrar(this.login().trim(), this.atual());
      await this.auth.trocarSenha(this.atual(), this.nova());
      this.avisos.sucesso('Senha alterada. Você já está dentro.');
      await this.router.navigateByUrl('/');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }
}
