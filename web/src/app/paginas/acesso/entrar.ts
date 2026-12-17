import { afterNextRender, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { zoomTela } from '../../core/aparencia';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { Carregando } from '../../shared/carregando';
import { Icone } from '../../shared/icone';
import { Marca } from '../../shared/marca';
import { CampoAcesso } from './campo-acesso';
import { TelaAcesso } from './tela-acesso';

@Component({
  selector: 'of-entrar',
  imports: [RouterLink, TelaAcesso, CampoAcesso, Marca, Icone, Carregando],
  template: `
    <of-tela-acesso>
      @if (fase() !== 'login') {
        <div class="ent-abertura" aria-hidden="true">
          <div class="ent-revelar" [class.ent-revelar-ativo]="fase() === 'abertura'">
            <div #marcaAbertura><of-marca [altura]="alturaAbertura" /></div>
          </div>
        </div>
      }

      <section class="acs-cartao ent-cartao" [class.ent-visivel]="fase() !== 'abertura'" [attr.inert]="fase() === 'abertura' ? '' : null">
        <header class="acs-cabecalho">
          <div #marcaCartao class="ent-marca-cartao" [class.ent-visivel]="fase() === 'login'"><of-marca [altura]="40" /></div>
          <h1 class="acs-titulo">Bem-vindo de volta!</h1>
          <p class="acs-subtitulo">Entre com suas credenciais para acessar o Omniflow.</p>
        </header>

        <form class="acs-form" (submit)="$event.preventDefault(); entrar()">
          <of-campo-acesso id="login" rotulo="Login" icone="usuario" placeholder="seu.usuario" autocomplete="username"
            [autofocus]="true" [erro]="tentou() && !login() ? 'Informe o login.' : null" [(valor)]="login" />
          <of-campo-acesso id="senha" rotulo="Senha" icone="cadeado" placeholder="••••••••" autocomplete="current-password"
            [senha]="true" [erro]="tentou() && !senha() ? 'Informe a senha.' : null" [(valor)]="senha">
            <a acao class="acs-link" routerLink="/esqueci-senha">Esqueci minha senha</a>
          </of-campo-acesso>
          <button type="submit" class="acs-enviar" [disabled]="enviando()">
            <of-icone nome="entrar" />
            {{ enviando() ? 'Entrando…' : 'Entrar' }}
          </button>
        </form>

        <footer class="acs-rodape">
          <span>Quer trocar sua senha? <a class="acs-link" routerLink="/alterar-senha">Alterar senha</a></span>
        </footer>
      </section>
    </of-tela-acesso>

    @if (enviando()) {
      <of-carregando [telaCheia]="true" texto="Entrando…" />
    }
  `,
  styleUrls: ['./acesso.css'],
  styles: `
    .ent-abertura { position: absolute; inset: 0; display: grid; place-items: center; z-index: 3; pointer-events: none; }
    .ent-revelar { padding: 16px; max-width: 100%; }
    .ent-revelar-ativo {
      -webkit-mask-image: linear-gradient(90deg, #000 42%, transparent 58%);
      mask-image: linear-gradient(90deg, #000 42%, transparent 58%);
      -webkit-mask-size: 260% 100%;
      mask-size: 260% 100%;
      -webkit-mask-repeat: no-repeat;
      mask-repeat: no-repeat;
      animation: ent-revelar 1.6s var(--curva) both;
    }
    .ent-cartao { opacity: 0; transition: opacity 1.1s var(--curva); }
    .ent-cartao.ent-visivel { opacity: 1; }
    .ent-marca-cartao { opacity: 0; }
    .ent-marca-cartao.ent-visivel { opacity: 1; }
    @keyframes ent-revelar {
      0% { -webkit-mask-position: 100% 0; mask-position: 100% 0; opacity: 0; filter: blur(10px); }
      30% { opacity: 1; }
      100% { -webkit-mask-position: 0% 0; mask-position: 0% 0; opacity: 1; filter: blur(0); }
    }
  `,
})
export class Entrar {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  protected readonly alturaAbertura = typeof innerWidth !== 'undefined' && innerWidth < 480 ? 44 : 72;
  protected readonly fase = signal<'abertura' | 'voo' | 'login'>(this.deveAbrir() ? 'abertura' : 'login');
  protected readonly login = signal('');
  protected readonly senha = signal('');
  protected readonly tentou = signal(false);
  protected readonly enviando = signal(false);

  private readonly marcaAbertura = viewChild<ElementRef<HTMLElement>>('marcaAbertura');
  private readonly marcaCartao = viewChild.required<ElementRef<HTMLElement>>('marcaCartao');

  constructor() {
    let espera: ReturnType<typeof setTimeout> | undefined;
    afterNextRender(() => {
      if (this.fase() === 'abertura') espera = setTimeout(() => this.voarParaOCartao(), 1900);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(espera));
  }

  async entrar(): Promise<void> {
    this.tentou.set(true);
    if (!this.login().trim() || !this.senha()) return;
    this.enviando.set(true);
    try {
      await this.auth.entrar(this.login().trim(), this.senha());
      await this.router.navigateByUrl('/');
    } catch (erro) {
      this.avisos.erro(erro);
      this.enviando.set(false);
    }
  }

  private voarParaOCartao(): void {
    const origem = this.marcaAbertura()?.nativeElement;
    const destino = this.marcaCartao().nativeElement;
    if (!origem) {
      this.fase.set('login');
      return;
    }
    const z = zoomTela();
    const de = origem.getBoundingClientRect();
    const para = destino.getBoundingClientRect();
    const escala = para.height / de.height;
    const dx = (para.left + para.width / 2 - (de.left + de.width / 2)) / z;
    const dy = (para.top + para.height / 2 - (de.top + de.height / 2)) / z;
    const voo = origem.animate(
      [{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${escala})` }],
      { duration: 1100, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' }
    );
    this.fase.set('voo');
    voo.onfinish = () => this.fase.set('login');
  }

  private deveAbrir(): boolean {
    const anterior = this.router.currentNavigation()?.previousNavigation?.finalUrl?.toString() ?? '';
    const vemDoAcesso = /^\/(esqueci-senha|alterar-senha|definir-senha)/.test(anterior);
    return !vemDoAcesso && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('sem-animacao');
  }
}
