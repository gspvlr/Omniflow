import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { Icone } from '../../shared/icone';
import { Marca } from '../../shared/marca';
import { CampoAcesso } from './campo-acesso';
import { TelaAcesso } from './tela-acesso';

@Component({
  selector: 'of-esqueci-senha',
  imports: [RouterLink, TelaAcesso, CampoAcesso, Marca, Icone],
  template: `
    <of-tela-acesso>
      <section class="acs-cartao acs-surgir">
        <header class="acs-cabecalho">
          <of-marca [altura]="40" />
          <h1 class="acs-titulo">Esqueceu sua senha?</h1>
          <p class="acs-subtitulo">
            {{ enviado() ? 'Confira sua caixa de entrada.' : 'Informe seu login ou e-mail e enviamos um link para você criar uma senha nova.' }}
          </p>
        </header>

        @if (enviado()) {
          <div class="acs-sucesso acs-surgir">
            <span class="acs-sucesso-icone"><of-icone nome="email" /></span>
            <p>Se houver um cadastro com <strong>{{ identificacao() }}</strong>, o link chega em instantes. Ele vale por 1 hora; veja também o spam.</p>
            <button type="button" class="acs-link" (click)="enviado.set(false)">Não recebeu? Enviar de novo</button>
          </div>
        } @else {
          <form class="acs-form" (submit)="$event.preventDefault(); enviar()">
            <of-campo-acesso id="identificacao" rotulo="Login ou e-mail" icone="email" placeholder="seu.usuario ou nome@empresa.com"
              autocomplete="username" [autofocus]="true" [erro]="tentou() && !identificacao().trim() ? 'Informe seu login ou e-mail.' : null"
              [(valor)]="identificacao" />
            <button type="submit" class="acs-enviar" [disabled]="enviando()">
              <of-icone nome="email" />
              {{ enviando() ? 'Enviando…' : 'Enviar link' }}
            </button>
          </form>
        }

        <footer class="acs-rodape">
          <a class="acs-link acs-voltar" routerLink="/entrar"><of-icone nome="voltar" /> Voltar para o login</a>
        </footer>
      </section>
    </of-tela-acesso>
  `,
  styleUrls: ['./acesso.css'],
})
export class EsqueciSenha {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);

  protected readonly identificacao = signal('');
  protected readonly tentou = signal(false);
  protected readonly enviando = signal(false);
  protected readonly enviado = signal(false);

  async enviar(): Promise<void> {
    this.tentou.set(true);
    if (!this.identificacao().trim()) return;
    this.enviando.set(true);
    try {
      await this.auth.esqueciSenha(this.identificacao().trim());
      this.enviado.set(true);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.enviando.set(false);
    }
  }
}
