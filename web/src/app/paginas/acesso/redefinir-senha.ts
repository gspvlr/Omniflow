import { Component, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService, mensagemDeErro } from '../../core/avisos';
import { Carregando } from '../../shared/carregando';
import { ForcaSenha, senhaForte } from '../../shared/forca-senha';
import { Icone } from '../../shared/icone';
import { Marca } from '../../shared/marca';
import { CampoAcesso } from './campo-acesso';
import { TelaAcesso } from './tela-acesso';

@Component({
  selector: 'of-redefinir-senha',
  imports: [RouterLink, TelaAcesso, CampoAcesso, Marca, Icone, Carregando, ForcaSenha],
  template: `
    <of-tela-acesso>
      <section class="acs-cartao acs-surgir">
        <header class="acs-cabecalho">
          <of-marca [altura]="40" />
          @if (!carregando() && !erro()) {
            <h1 class="acs-titulo">{{ finalidade() === 'D' ? 'Boas-vindas, ' + nome() + '!' : 'Criar nova senha' }}</h1>
            <p class="acs-subtitulo">{{ finalidade() === 'D' ? 'Crie sua senha para começar a usar o Omniflow.' : 'Olá, ' + nome() + '. Escolha uma senha nova para sua conta.' }}</p>
          } @else if (erro()) {
            <h1 class="acs-titulo">Link indisponível</h1>
          }
        </header>

        @if (carregando()) {
          <of-carregando texto="Conferindo o link…" />
        } @else if (erro()) {
          <div class="acs-sucesso">
            <p>{{ erro() }}</p>
            <a class="acs-enviar" routerLink="/esqueci-senha"><of-icone nome="email" /> Pedir um novo link</a>
          </div>
        } @else {
          <form class="acs-form" (submit)="$event.preventDefault(); salvar()">
            <of-campo-acesso id="nova" rotulo="Nova senha" icone="cadeado" placeholder="••••••••" autocomplete="new-password"
              [senha]="true" [autofocus]="true" [(valor)]="nova" />
            <of-campo-acesso id="confirmacao" rotulo="Confirme a nova senha" icone="cadeado" placeholder="••••••••" autocomplete="new-password"
              [senha]="true" [(valor)]="confirmacao" />
            <of-forca-senha [senha]="nova()" [confirmacao]="confirmacao()" />
            <button type="submit" class="acs-enviar" [disabled]="salvando()">
              <of-icone nome="chave" />
              {{ salvando() ? 'Salvando…' : 'Salvar senha' }}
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
export class RedefinirSenha implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  readonly token = input.required<string>();
  protected readonly carregando = signal(true);
  protected readonly erro = signal<string | null>(null);
  protected readonly nome = signal('');
  protected readonly finalidade = signal<'D' | 'R'>('R');
  protected readonly nova = signal('');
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
    if (!senhaForte(this.nova()) || this.nova() !== this.confirmacao()) {
      this.avisos.info('A senha precisa cumprir todos os itens da lista.');
      return;
    }
    this.salvando.set(true);
    try {
      await this.auth.definirSenha(this.token(), this.nova());
      this.avisos.sucesso('Senha salva. Entre com ela agora.');
      await this.router.navigateByUrl('/entrar');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }
}
