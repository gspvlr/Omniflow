import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { TemaService } from '../../core/tema';
import { Carregando } from '../../shared/carregando';
import { Dialogo } from '../../shared/dialogo';
import { Marca } from '../../shared/marca';

@Component({
  selector: 'of-entrar',
  imports: [ReactiveFormsModule, Marca, Carregando, Dialogo],
  templateUrl: './entrar.html',
  styleUrl: './entrar.css',
})
export class Entrar {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly tema = inject(TemaService);
  protected readonly enviando = signal(false);
  protected readonly senhaVisivel = signal(false);

  protected readonly esqueciAberto = signal(false);
  protected readonly identificacao = signal('');
  protected readonly enviandoLink = signal(false);
  protected readonly linkEnviado = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    login: ['', Validators.required],
    senha: ['', Validators.required],
  });

  async entrar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    try {
      const { login, senha } = this.form.getRawValue();
      await this.auth.entrar(login, senha);
      await this.router.navigateByUrl('/solicitacoes');
    } catch (erro) {
      this.avisos.erro(erro);
      this.enviando.set(false);
    }
  }

  protected abrirEsqueci(): void {
    this.identificacao.set(this.form.controls.login.value);
    this.linkEnviado.set(false);
    this.esqueciAberto.set(true);
  }

  protected async enviarLink(): Promise<void> {
    if (!this.identificacao().trim()) {
      this.avisos.info('Informe seu usuário ou e-mail.');
      return;
    }
    this.enviandoLink.set(true);
    try {
      await this.auth.esqueciSenha(this.identificacao().trim());
      this.linkEnviado.set(true);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.enviandoLink.set(false);
    }
  }
}
