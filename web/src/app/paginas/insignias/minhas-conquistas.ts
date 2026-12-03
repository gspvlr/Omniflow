import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { capital, CATEGORIAS, Conquista, DiaCheckIn, InsigniasService, NIVEIS, ORDEM_CATEGORIAS, PostMural, previa, RARIDADES } from '../../core/insignias';
import { Carregando } from '../../shared/carregando';
import { Icone } from '../../shared/icone';
import { Abas } from '../../shared/lista';
import { Medalha, Medalha3d, MedalhaPlana } from '../../shared/medalha';
import { tituloDaPagina } from '../../layout/trilha-topo';

const NOMES_TELA: Record<string, string> = {
  '/': 'Acompanhamento', '/solicitacoes': 'Solicitações', '/aprovacoes': 'Aprovações', '/ordens': 'Ordens de compra', '/painel': 'Painel de compras', '/organograma': 'Organograma',
};

@Component({
  selector: 'of-minhas-conquistas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, Icone, Abas, Medalha, Medalha3d, MedalhaPlana, Carregando],
  templateUrl: './minhas-conquistas.html',
  styleUrl: './minhas-conquistas.css',
})
export class MinhasConquistas implements OnInit {
  protected readonly servico = inject(InsigniasService);
  protected readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  protected readonly categorias = CATEGORIAS;
  protected readonly raridades = RARIDADES;
  protected readonly metais = NIVEIS;
  protected readonly capital = capital;
  protected readonly carregando = signal(true);
  protected readonly lista = signal<Conquista[]>([]);
  protected readonly mural = signal<PostMural[]>([]);
  protected readonly filtro = signal('todas');
  protected readonly area = signal('todas');
  protected readonly busca = signal('');
  protected readonly det = signal<Conquista | null>(null);
  protected readonly nome = computed(() => this.auth.usuario()?.nome ?? '');

  private readonly noFiltro = (c: Conquista, f: string) =>
    f === 'ganhas' ? !!c.concedidaEm : f === 'andamento' ? !c.concedidaEm && c.revelacao === 'v' : f === 'descobrir' ? !c.concedidaEm && c.revelacao !== 'v' : true;

  protected readonly abas = computed(() => [
    { id: 'todas', rotulo: 'Todas', quantidade: this.contar('todas') },
    { id: 'ganhas', rotulo: 'Conquistadas', quantidade: this.contar('ganhas') },
    { id: 'andamento', rotulo: 'Em andamento', quantidade: this.contar('andamento') },
    { id: 'descobrir', rotulo: 'A descobrir', quantidade: this.contar('descobrir') },
  ]);
  protected readonly andamento = computed(() => this.lista().filter(c => !c.concedidaEm && c.revelacao === 'v' && (c.atual ?? 0) > 0).length);
  protected readonly areas = computed(() => ORDEM_CATEGORIAS.filter(k => this.lista().some(c => c.categoria === k)).map(id => ({ id, nome: CATEGORIAS[id] })));
  protected readonly linhas = computed(() => {
    const termo = this.busca().trim().toLowerCase();
    const todas = this.lista();
    return todas
      .filter(c => this.noFiltro(c, this.filtro()) && (this.area() === 'todas' || c.categoria === this.area())
        && (!termo || c.nome.toLowerCase().includes(termo) || c.texto.toLowerCase().includes(termo)))
      .sort((a, b) => Number(!!b.concedidaEm) - Number(!!a.concedidaEm) || Number(b.revelacao === 'v') - Number(a.revelacao === 'v') || todas.indexOf(a) - todas.indexOf(b));
  });
  protected readonly grupos = computed(() =>
    ORDEM_CATEGORIAS.map(categoria => {
      const itens = this.linhas().filter(c => c.categoria === categoria);
      return { categoria, itens, ganhas: itens.filter(c => c.concedidaEm).length };
    }).filter(g => g.itens.length));
  protected readonly voltas = computed(() => (this.mural().length > 5 ? [0, 1] : [0]));
  protected readonly duracaoMural = computed(() => Math.max(20, this.mural().length * 4));
  protected readonly previaDet = computed(() => {
    const c = this.det();
    return c ? previa({ ...c, texto: c.iconeTexto }, c.nivel, c.concedidaEm) : null;
  });

  constructor() {
    tituloDaPagina.set('Minhas conquistas');
    const relogio = setInterval(() => this.servico.mural().then(m => this.mural.set(m)).catch(() => {}), 60_000);
    inject(DestroyRef).onDestroy(() => { clearInterval(relogio); tituloDaPagina.set(null); });
  }

  async ngOnInit(): Promise<void> {
    try {
      const [lista, mural] = await Promise.all([this.servico.meuCatalogo(), this.servico.mural(), this.servico.statusCheckIn()]);
      this.lista.set(lista);
      this.mural.set(mural);
    } catch (e) {
      this.avisos.erro(e);
    } finally {
      this.carregando.set(false);
    }
  }

  protected contar(f: string): number {
    return this.lista().filter(c => this.noFiltro(c, f)).length;
  }

  protected previaDe(c: Conquista) {
    return previa({ ...c, texto: c.iconeTexto }, c.nivel);
  }

  protected previaPost(p: PostMural) {
    return previa({ ...p, texto: p.iconeTexto }, p.nivel);
  }

  protected abrir(c: Conquista): void {
    this.det.set(c);
  }

  protected indices(n: number): number[] {
    return Array.from({ length: Math.min(n, 3) }, (_, i) => i);
  }

  protected alcancado(c: Conquista, k: number): boolean {
    return !!c.nivel && NIVEIS.indexOf(c.nivel) >= k;
  }

  protected tituloNivel(c: Conquista): string {
    if (!c.niveis) return '';
    const atual = c.nivel ? NIVEIS.indexOf(c.nivel) : -1;
    if (atual >= c.niveis.length - 1) return `Você chegou ao nível máximo: ${capital(NIVEIS[c.niveis.length - 1])}.`;
    const prox = atual + 1;
    const falta = c.atual !== null ? c.niveis[prox] - c.atual : null;
    const rumo = `${capital(NIVEIS[prox])} a partir de ${this.numero(c.niveis[prox])}` + (falta && falta > 0 ? `, faltam ${this.numero(falta)}` : '');
    return atual < 0 ? `Primeiro nível: ${rumo}.` : `Você está em ${capital(NIVEIS[atual])}. Próximo: ${rumo}.`;
  }

  protected pct(c: Conquista): number {
    return Math.min(100, ((c.atual ?? 0) * 100) / (c.alvo || 1));
  }

  protected numero(v: number | null): string {
    return (v ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  }

  protected uteis(semana: DiaCheckIn[]): DiaCheckIn[] {
    return semana.filter(d => { const x = new Date(d.dia).getDay(); return x !== 0 && x !== 6; });
  }

  protected inicialDia(dia: string): string {
    return new Date(dia).toLocaleDateString('pt-BR', { weekday: 'short' }).charAt(0).toUpperCase();
  }

  protected rotuloDia(dia: string): string {
    return new Date(dia).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
  }

  protected nomeTela(rota: string): string {
    return NOMES_TELA[rota] ?? capital(rota.replace(/^\//, '').split('/').pop()!.replace(/-/g, ' '));
  }

  protected iniciais(nome: string): string {
    const p = nome.split(/[ .]+/).filter(Boolean);
    return p.length ? (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase() : '?';
  }

  protected quando(data: string): string {
    const dif = (Date.now() - new Date(data).getTime()) / 60000;
    return dif < 1 ? 'agora' : dif < 60 ? `há ${Math.floor(dif)} min` : dif < 1440 ? `há ${Math.floor(dif / 60)} h` : dif < 2880 ? 'ontem' : `há ${Math.floor(dif / 1440)} dias`;
  }
}
