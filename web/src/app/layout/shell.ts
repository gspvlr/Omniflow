import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth';
import { TemaService } from '../core/tema';
import { Marca } from '../shared/marca';

@Component({
  selector: 'of-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Marca],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);
  protected readonly menuAberto = signal(false);

  protected iniciais(nome: string): string {
    const partes = nome.trim().split(/\s+/);
    return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
  }
}
