import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth';
import { MenuService } from '../core/menu';
import { PerfilService } from '../core/perfil';
import { TemaService } from '../core/tema';
import { formatarTelefone, iniciais } from '../shared/formatos';
import { Icone, iconeModulo } from '../shared/icone';
import { Marca } from '../shared/marca';
import { AlterarSenha } from './alterar-senha';
import { FotoPerfil } from './foto-perfil';

const CHAVE_GRUPOS = 'omniflow.menu.grupos';

function ler(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor);
  } catch {}
}

function lerFechados(): string[] {
  try {
    const lista = JSON.parse(ler(CHAVE_GRUPOS) ?? '[]');
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

@Component({
  selector: 'of-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Marca, AlterarSenha, Icone, FotoPerfil],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly tema = inject(TemaService);
  protected readonly perfil = inject(PerfilService);
  private readonly menu = inject(MenuService);
  private readonly router = inject(Router);
  protected readonly menuAberto = signal(false);
  protected readonly contaAberta = signal(false);
  protected readonly senhaAberta = signal(false);
  protected readonly fotoAberta = signal(false);
  protected readonly fixo = this.menu.fixo;
  protected readonly telefone = formatarTelefone;
  protected readonly iniciais = iniciais;
  protected readonly ondeTrabalha = computed(() => {
    const p = this.perfil.perfil();
    return [p?.departamento, p?.filial].filter(Boolean).join(' · ');
  });
  protected readonly expandido = signal(false);
  protected readonly compacto = computed(() => !this.fixo() && !this.expandido() && !this.menuAberto());
  protected readonly fechados = signal(lerFechados());
  private readonly url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)), { initialValue: this.router.url });
  private espera?: ReturnType<typeof setTimeout>;

  protected alternarFixo(): void {
    clearTimeout(this.espera);
    this.menu.alternar();
    this.expandido.set(false);
  }

  protected abrirConta(): void {
    this.contaAberta.update(aberta => !aberta);
    if (this.contaAberta()) this.perfil.carregar().catch(() => {});
  }

  protected passar(dentro: boolean): void {
    clearTimeout(this.espera);
    if (this.fixo() || dentro === this.expandido()) return;
    this.espera = setTimeout(() => this.expandido.set(dentro), dentro ? 140 : 260);
  }

  protected sairFoco(evento: FocusEvent): void {
    const lateral = evento.currentTarget as HTMLElement;
    if (!lateral.contains(evento.relatedTarget as Node | null)) this.passar(false);
  }

  protected grupoAberto(grupo: { grupo: string; itens: { url: string }[] }): boolean {
    return !this.fechados().includes(grupo.grupo) || grupo.itens.some(i => this.url().startsWith(i.url));
  }

  protected alternarGrupo(grupo: string): void {
    this.fechados.update(l => (l.includes(grupo) ? l.filter(g => g !== grupo) : [...l, grupo]));
    gravar(CHAVE_GRUPOS, JSON.stringify(this.fechados()));
  }

  protected readonly icone = iconeModulo;
}
