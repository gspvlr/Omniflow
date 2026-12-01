import { Component, computed, input } from '@angular/core';

export function senhaForte(senha: string): boolean {
  return senha.length >= 8 && /\p{L}/u.test(senha) && /\d/.test(senha);
}

@Component({
  selector: 'of-forca-senha',
  template: `
    <ul class="fsn">
      @for (regra of regras(); track regra.texto) {
        <li [class.fsn-ok]="regra.ok"><span aria-hidden="true">{{ regra.ok ? '✓' : '·' }}</span>{{ regra.texto }}</li>
      }
    </ul>
  `,
  styles: `
    .fsn { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13.5px; color: var(--tinta-2); }
    .fsn li { display: inline-flex; gap: 6px; transition: color var(--t-3) var(--curva); }
    .fsn-ok { color: var(--sucesso); }
  `,
})
export class ForcaSenha {
  readonly senha = input('');
  readonly confirmacao = input<string | null>(null);
  protected readonly regras = computed(() => {
    const senha = this.senha();
    const regras = [
      { texto: '8 caracteres ou mais', ok: senha.length >= 8 },
      { texto: 'letras', ok: /\p{L}/u.test(senha) },
      { texto: 'números', ok: /\d/.test(senha) },
    ];
    if (this.confirmacao() !== null) regras.push({ texto: 'confirmação igual', ok: !!senha && senha === this.confirmacao() });
    return regras;
  });
}
