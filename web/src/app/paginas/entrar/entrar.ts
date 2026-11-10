import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { TemaService } from '../../core/tema';
import { Marca } from '../../shared/marca';

@Component({
  selector: 'of-entrar',
  imports: [ReactiveFormsModule, Marca],
  templateUrl: './entrar.html',
  styleUrl: './entrar.css',
})
export class Entrar {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly tema = inject(TemaService);
  protected readonly enviando = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    login: ['admin', Validators.required],
    senha: ['admin', Validators.required],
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
    } finally {
      this.enviando.set(false);
    }
  }
}
