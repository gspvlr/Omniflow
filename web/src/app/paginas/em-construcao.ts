import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'of-em-construcao',
  template: `
    <section class="emc vidro surgir">
      <h1 class="titulo-pagina">{{ titulo }}</h1>
      <p>Esta tela ainda está em construção.</p>
    </section>
  `,
  styles: `
    .emc { padding: 24px; display: flex; flex-direction: column; gap: 8px; }
    .emc p { color: var(--tinta-2); }
  `,
})
export class EmConstrucao {
  protected readonly titulo = inject(Router).url.split('/').filter(Boolean).pop()?.replace(/-/g, ' ') ?? '';
}
