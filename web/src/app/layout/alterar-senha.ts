import { Component, inject, input, output, signal } from '@angular/core';
import { AuthService } from '../core/auth';
import { AvisosService } from '../core/avisos';
import { Dialogo } from '../shared/dialogo';
import { ForcaSenha, senhaForte } from '../shared/forca-senha';

@Component({
  selector: 'of-alterar-senha',
  imports: [Dialogo, ForcaSenha],
  template: `
    <of-dialogo titulo="Alterar senha" [aberto]="aberto()" (fechado)="fechado.emit()">
      @if (obrigatoria()) {
        <p class="als-aviso">Por segurança, troque a senha provisória antes de continuar.</p>
      }
      <form class="als-form" (submit)="$event.preventDefault(); salvar()">
        <label class="campo">
          <span>Senha atual</span>
          <input type="password" autocomplete="current-password" [value]="atual()" (input)="atual.set($any($event.target).value)" />
        </label>
        <label class="campo">
          <span>Nova senha</span>
          <input type="password" autocomplete="new-password" [value]="nova()" (input)="nova.set($any($event.target).value)" />
        </label>
        <label class="campo">
          <span>Confirme a nova senha</span>
          <input type="password" autocomplete="new-password" [value]="confirmacao()" (input)="confirmacao.set($any($event.target).value)" />
        </label>
        <of-forca-senha [senha]="nova()" [confirmacao]="confirmacao()" />
      </form>
      <ng-container rodape>
        <button type="button" class="btn" (click)="fechado.emit()">Cancelar</button>
        <button type="button" class="btn btn-primario" [disabled]="salvando()" (click)="salvar()">{{ salvando() ? 'Salvando…' : 'Salvar' }}</button>
      </ng-container>
    </of-dialogo>
  `,
  styles: `
    .als-form { display: flex; flex-direction: column; gap: 14px; }
    .als-aviso { margin-bottom: 14px; padding: 10px 12px; border-radius: var(--raio); background: var(--lavanda-fundo); color: var(--lavanda-forte); }
  `,
})
export class AlterarSenha {
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);

  readonly aberto = input(false);
  readonly obrigatoria = input(false);
  readonly fechado = output<void>();

  protected readonly atual = signal('');
  protected readonly nova = signal('');
  protected readonly confirmacao = signal('');
  protected readonly salvando = signal(false);

  protected async salvar(): Promise<void> {
    if (!this.atual() || !senhaForte(this.nova()) || this.nova() !== this.confirmacao()) {
      this.avisos.info('Preencha a senha atual e uma nova senha que cumpra todos os itens.');
      return;
    }
    this.salvando.set(true);
    try {
      await this.auth.trocarSenha(this.atual(), this.nova());
      this.avisos.sucesso('Senha alterada');
      this.atual.set('');
      this.nova.set('');
      this.confirmacao.set('');
      this.fechado.emit();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }
}
