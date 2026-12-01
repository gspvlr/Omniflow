import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { AvisosIlha } from './shared/avisos-ilha';
import { Carregando } from './shared/carregando';
import { Interacoes } from './shared/interacoes';

@Component({
  imports: [RouterOutlet, AvisosIlha, Carregando, Interacoes],
  selector: 'app-root',
  template: `
    <router-outlet />
    <of-avisos-ilha />
    <of-interacoes />
    @if (navegando()) {
      <of-carregando [telaCheia]="true" />
    }
  `,
})
export class App {
  protected readonly navegando = signal(false);
  private espera?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe(evento => {
        if (evento instanceof NavigationStart) {
          this.espera = setTimeout(() => this.navegando.set(true), 250);
        } else if (evento instanceof NavigationEnd || evento instanceof NavigationCancel || evento instanceof NavigationError) {
          clearTimeout(this.espera);
          this.navegando.set(false);
        }
      });
  }
}
