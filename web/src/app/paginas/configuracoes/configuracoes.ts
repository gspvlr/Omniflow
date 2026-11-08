import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { MenuService } from '../../core/menu';
import { PerfilService } from '../../core/perfil';
import { TemaService } from '../../core/tema';
import { AlterarSenha } from '../../layout/alterar-senha';
import { FotoPerfil } from '../../layout/foto-perfil';
import { Atalhos } from '../../shared/atalhos';
import { Cabecalho } from '../../shared/cabecalho';
import { digitos, formatarTelefone, iniciais } from '../../shared/formatos';
import { Icone, NomeIcone } from '../../shared/icone';

type Secao = 'perfil' | 'seguranca' | 'preferencias';

const secoes: { id: Secao; rotulo: string; dica: string; icone: NomeIcone }[] = [
  { id: 'perfil', rotulo: 'Meu perfil', dica: 'Foto, contato e lotação', icone: 'usuario' },
  { id: 'seguranca', rotulo: 'Segurança', dica: 'Senha e acesso', icone: 'cadeado' },
  { id: 'preferencias', rotulo: 'Preferências', dica: 'Tema, menu e atalhos', icone: 'ajustes' },
];

function tempoDesde(data: string | null): string {
  if (!data) return '';
  const inicio = new Date(data);
  const hoje = new Date();
  let meses = (hoje.getFullYear() - inicio.getFullYear()) * 12 + hoje.getMonth() - inicio.getMonth();
  if (hoje.getDate() < inicio.getDate()) meses--;
  if (meses < 1) return 'há menos de um mês';
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const partes = [anos ? `${anos} ${anos === 1 ? 'ano' : 'anos'}` : '', resto ? `${resto} ${resto === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean);
  return `há ${partes.join(' e ')}`;
}

@Component({
  selector: 'of-configuracoes',
  imports: [DatePipe, Cabecalho, Icone, AlterarSenha, FotoPerfil, Atalhos],
  templateUrl: './configuracoes.html',
  styleUrl: './configuracoes.css',
})
export class Configuracoes implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly perfilServico = inject(PerfilService);
  protected readonly tema = inject(TemaService);
  protected readonly menu = inject(MenuService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);

  readonly secao = input<string | undefined>();
  protected readonly secoes = secoes;
  protected readonly ativa = linkedSignal<Secao>(() => secoes.find(s => s.id === this.secao())?.id ?? 'perfil');
  protected readonly perfil = this.perfilServico.perfil;
  protected readonly telefone = linkedSignal(() => this.perfil()?.telefone ?? '');
  protected readonly celular = linkedSignal(() => this.perfil()?.celular ?? '');
  protected readonly mudouContato = computed(() => this.telefone() !== (this.perfil()?.telefone ?? '') || this.celular() !== (this.perfil()?.celular ?? ''));
  protected readonly contatoValido = computed(() => [this.telefone(), this.celular()].every(t => !t || t.length === 10 || t.length === 11));
  protected readonly salvando = signal(false);
  protected readonly fotoAberta = signal(false);
  protected readonly senhaAberta = signal(false);
  protected readonly atalhosAbertos = signal(false);
  protected readonly formatar = formatarTelefone;
  protected readonly iniciais = iniciais;
  protected readonly tempoDesde = tempoDesde;

  async ngOnInit(): Promise<void> {
    try {
      await this.perfilServico.carregar();
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected ir(secao: Secao): void {
    this.ativa.set(secao);
    this.router.navigate([], { queryParams: { secao }, replaceUrl: true });
  }

  protected digitar(campo: 'telefone' | 'celular', valor: string): void {
    (campo === 'telefone' ? this.telefone : this.celular).set(digitos(valor).slice(0, 11));
  }

  protected async salvarContato(): Promise<void> {
    if (!this.contatoValido()) {
      this.avisos.info('Telefone e celular precisam ter DDD e 8 ou 9 dígitos.');
      return;
    }
    this.salvando.set(true);
    try {
      await this.perfilServico.salvarContato(this.telefone() || null, this.celular() || null);
      this.avisos.sucesso('Contato atualizado');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.salvando.set(false);
    }
  }

  protected async copiar(texto: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
      this.avisos.sucesso('Copiado');
    } catch {
      this.avisos.info(texto);
    }
  }

  protected definirTema(escuro: boolean): void {
    if ((this.tema.tema() === 'escuro') !== escuro) this.tema.alternar();
  }
}
