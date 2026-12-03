import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService } from '../../core/avisos';
import { capital, CATEGORIAS, Concessao, Insignia, InsigniaComResumo, InsigniasService, MedalhaPerfil, NIVEIS, ORDEM_CATEGORIAS, previa, RARIDADES } from '../../core/insignias';
import { PreviaMedalha } from '../../layout/previa-medalha';
import { Cabecalho } from '../../shared/cabecalho';
import { Carregando } from '../../shared/carregando';
import { Icone } from '../../shared/icone';
import { Abas } from '../../shared/lista';
import { Medalha3d, MedalhaPlana } from '../../shared/medalha';

const FILTROS: [string, string][] = [['todas', 'Todas'], ['apurada', 'Pela regra'], ['manual', 'À mão'], ['planejada', 'Planejadas'], ['desligada', 'Inativas']];

@Component({
  selector: 'of-insignias-config',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, Cabecalho, Carregando, Icone, Abas, Medalha3d, MedalhaPlana, PreviaMedalha],
  templateUrl: './insignias-config.html',
  styleUrl: './insignias-config.css',
})
export class InsigniasConfig implements OnInit {
  private readonly servico = inject(InsigniasService);
  private readonly avisos = inject(AvisosService);
  protected readonly categorias = CATEGORIAS;
  protected readonly raridades = RARIDADES;
  protected readonly metais = NIVEIS;
  protected readonly capital = capital;
  protected readonly areas = ORDEM_CATEGORIAS.map(id => ({ id, nome: CATEGORIAS[id] }));
  protected readonly carregando = signal(true);
  protected readonly lista = signal<InsigniaComResumo[]>([]);
  protected readonly podeAdministrar = signal(false);
  protected readonly apurando = signal(false);
  protected readonly salvando = signal(false);
  protected readonly filtro = signal('todas');
  protected readonly categoria = signal('todas');
  protected readonly busca = signal('');
  protected readonly det = signal<InsigniaComResumo | null>(null);
  protected readonly nivelPrevia = signal<string | null>(null);
  protected readonly tela = signal<MedalhaPerfil | null>(null);
  protected readonly donos = signal<Concessao[] | null>(null);
  protected readonly buscaDono = signal('');
  protected readonly paginaDono = signal(0);
  protected readonly concedendo = signal(false);
  protected readonly achados = signal<{ id: number; nome: string; login: string | null }[]>([]);
  protected readonly escolhido = signal<{ id: number; nome: string; login: string | null } | null>(null);
  protected readonly motivo = signal('');
  protected readonly erro = signal<string | null>(null);
  private espera = 0;

  private readonly noFiltro = (i: InsigniaComResumo, f: string) => f === 'todas' || (f === 'desligada' ? !i.ligada : i.insignia.situacao === f);
  protected readonly abas = computed(() => FILTROS.map(([id, rotulo]) => ({ id, rotulo, quantidade: this.lista().filter(i => this.noFiltro(i, id)).length })));
  protected readonly linhas = computed(() => {
    const termo = this.busca().trim().toLowerCase();
    return this.lista().filter(i => this.noFiltro(i, this.filtro()) && (this.categoria() === 'todas' || i.insignia.categoria === this.categoria())
      && (!termo || [i.insignia.nome, i.insignia.regra, i.insignia.porque].some(t => t.toLowerCase().includes(termo))));
  });
  protected readonly grupos = computed(() => ORDEM_CATEGORIAS.map(categoria => ({ categoria, itens: this.linhas().filter(i => i.insignia.categoria === categoria) })).filter(g => g.itens.length));
  protected readonly previaDet = computed(() => (this.det() ? this.previaDe(this.det()!.insignia, this.nivelPrevia()) : null));
  protected readonly donosFiltrados = computed(() => {
    const termo = this.buscaDono().trim().toLowerCase();
    return (this.donos() ?? []).filter(d => !termo || d.nomeUsuario.toLowerCase().includes(termo));
  });
  protected readonly paginaDonos = computed(() => this.donosFiltrados().slice(this.paginaDono() * 10, this.paginaDono() * 10 + 10));
  protected readonly fimPagina = computed(() => Math.min(this.donosFiltrados().length, this.paginaDono() * 10 + 10));

  async ngOnInit(): Promise<void> {
    await this.carregar();
  }

  private async carregar(): Promise<void> {
    try {
      const r = await this.servico.catalogo();
      this.lista.set(r.insignias);
      this.podeAdministrar.set(r.podeAdministrar);
      const d = this.det();
      if (d) this.det.set(r.insignias.find(i => i.insignia.chave === d.insignia.chave) ?? null);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.carregando.set(false);
    }
  }

  protected situacao(i: InsigniaComResumo): { texto: string; classe: string } {
    if (!i.ligada) return { texto: 'Inativa', classe: 'selo-neutro' };
    return i.insignia.situacao === 'apurada' ? { texto: 'Pela regra', classe: 'selo-sucesso' }
      : i.insignia.situacao === 'manual' ? { texto: 'À mão', classe: 'selo-neutro' } : { texto: 'Planejada', classe: 'selo-atencao' };
  }

  protected previaDe(i: Insignia, nivel: string | null): MedalhaPerfil {
    return previa(i, nivel);
  }

  protected indices(n: number): number[] {
    return Array.from({ length: Math.min(n, 3) }, (_, i) => i);
  }

  protected numero(v: number): string {
    return v.toLocaleString('pt-BR');
  }

  protected iniciais(nome: string): string {
    const p = nome.split(/[ .]+/).filter(Boolean);
    return p.length ? (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() : '?';
  }

  protected async abrir(i: InsigniaComResumo, conceder = false): Promise<void> {
    this.nivelPrevia.set(i.insignia.niveis ? NIVEIS[Math.min(i.insignia.niveis.length, 3) - 1] : null);
    this.det.set(i);
    this.donos.set(null);
    this.buscaDono.set('');
    this.paginaDono.set(0);
    this.concedendo.set(conceder);
    this.escolhido.set(null);
    this.motivo.set('');
    this.erro.set(null);
    this.donos.set(await this.servico.donos(i.insignia.chave).catch(() => []));
  }

  protected async apurar(): Promise<void> {
    this.apurando.set(true);
    try {
      const r = await this.servico.apurar();
      this.avisos.sucesso(r.novas ? `Apuração concluída: ${r.novas} ${r.novas === 1 ? 'insígnia concedida' : 'insígnias concedidas'}.` : 'Apuração concluída: nenhuma insígnia nova.');
      await this.carregar();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.apurando.set(false);
    }
  }

  protected async ligar(i: InsigniaComResumo): Promise<void> {
    this.salvando.set(true);
    try {
      await this.servico.ligar(i.insignia.chave, !i.ligada);
      this.avisos.sucesso(i.ligada ? `“${i.insignia.nome}” inativada; quem já tem continua com ela.` : `“${i.insignia.nome}” ativada.`);
      await this.carregar();
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.salvando.set(false);
    }
  }

  protected buscarPessoa(termo: string): void {
    clearTimeout(this.espera);
    if (termo.trim().length < 2) { this.achados.set([]); return; }
    this.espera = window.setTimeout(async () => this.achados.set(await this.servico.buscarUsuarios(termo.trim()).catch(() => [])), 300);
  }

  protected async conceder(): Promise<void> {
    const d = this.det();
    const u = this.escolhido();
    if (!d || !u) return;
    if (this.motivo().trim().length < 10) { this.erro.set('Descreva o motivo da concessão (mínimo de 10 letras).'); return; }
    this.salvando.set(true);
    this.erro.set(null);
    try {
      await this.servico.conceder(d.insignia.chave, u.id, this.motivo().trim());
      this.avisos.sucesso(`${d.insignia.nome} concedida a ${u.nome}.`);
      this.concedendo.set(false);
      await this.carregar();
      this.donos.set(await this.servico.donos(d.insignia.chave).catch(() => []));
    } catch (e) {
      const corpo = (e as { error?: { detail?: string } }).error;
      this.erro.set(corpo?.detail ?? 'Não foi possível conceder.');
    } finally {
      this.salvando.set(false);
    }
  }

  protected async revogar(o: Concessao): Promise<void> {
    try {
      await this.servico.revogar(o.id);
      this.avisos.info(`Insígnia revogada de ${o.nomeUsuario}.`);
      await this.carregar();
      this.donos.set(await this.servico.donos(o.chave).catch(() => []));
    } catch (e) {
      this.avisos.erro(e);
    }
  }
}
