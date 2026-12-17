import { HttpClient } from '@angular/common/http';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, OnInit, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { caixaSemZoom, zoomTela } from '../../core/aparencia';
import { API } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { Cabecalho } from '../../shared/cabecalho';
import { BarraFiltros, FiltroChip, FiltroOpcoes, OpcaoFiltro, resumoOpcoes } from '../../shared/filtros/filtros';
import { formatarMoeda, iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { Aba, Abas } from '../../shared/lista';
import { Carregando } from '../../shared/carregando';

interface Colaborador {
  id: number;
  idChefe: number | null;
  nome: string;
  cargo: string | null;
  eGestor: boolean;
  filial: string | null;
  departamento: string | null;
  email: string | null;
  dataAdmissao: string | null;
  foto: string | null;
}
interface AlcadaColaborador { idUsuario: number; departamento: string; filial: string; valor: number }
interface Organograma { idUsuario: number; colaboradores: Colaborador[]; alcadas: AlcadaColaborador[] | null }

const ZOOM_MIN = 0.3;
const ZOOM_MAX = 1.6;

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function opcoes(valores: (string | null)[]): OpcaoFiltro[] {
  return [...new Set(valores.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b)).map(v => ({ id: v, texto: v }));
}

@Component({
  selector: 'of-organograma',
  imports: [Carregando, NgTemplateOutlet, Cabecalho, Icone, Abas, BarraFiltros, FiltroChip, FiltroOpcoes],
  templateUrl: './organograma.html',
  styleUrl: './organograma.css',
  host: { '(document:keydown.escape)': 'selecionado.set(null)' },
})
export class OrganogramaPagina implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly avisos = inject(AvisosService);
  private readonly injector = inject(Injector);
  private readonly vp = viewChild<ElementRef<HTMLElement>>('vp');
  private readonly mundo = viewChild<ElementRef<HTMLElement>>('mundo');

  protected readonly iniciais = iniciais;
  protected readonly moeda = formatarMoeda;
  protected readonly resumo = resumoOpcoes;
  protected readonly dados = signal<Organograma | null>(null);
  protected readonly carregando = signal(true);
  protected readonly aba = signal('empresa');
  protected readonly busca = signal('');
  protected readonly filiais = signal<string[]>([]);
  protected readonly departamentos = signal<string[]>([]);
  protected readonly abertos = signal(new Set<number>());
  protected readonly selecionado = signal<number | null>(null);
  protected readonly zoom = signal(1);
  protected readonly posicao = signal({ x: 0, y: 0 });
  protected readonly arrastando = signal(false);
  protected readonly animando = signal(false);
  protected readonly podeTelaCheia = typeof document !== 'undefined' && !!document.fullscreenEnabled;
  private readonly ponteiros = new Map<number, { x: number; y: number }>();
  private arrasto: { x: number; y: number; px: number; py: number; moveu: boolean } | null = null;
  private pinca: { dist: number; zoom: number; px: number; py: number; mx: number; my: number } | null = null;

  protected readonly alcadas = computed(() => this.aba() === 'alcadas');
  protected readonly porId = computed(() => new Map((this.dados()?.colaboradores ?? []).map(c => [c.id, c])));
  protected readonly eu = computed(() => this.dados()?.idUsuario ?? null);
  private readonly chefe = computed(() => {
    const ids = this.porId();
    return new Map([...ids.values()].filter(c => c.idChefe !== null && ids.has(c.idChefe)).map(c => [c.id, c.idChefe!]));
  });
  private readonly filhosDe = computed(() => {
    const mapa = new Map<number, Colaborador[]>();
    for (const [id, chefe] of this.chefe()) mapa.set(chefe, [...(mapa.get(chefe) ?? []), this.porId().get(id)!]);
    return mapa;
  });
  protected readonly total = computed(() => {
    const total = new Map<number, number>();
    const contar = (id: number): number => {
      const n = (this.filhosDe().get(id) ?? []).reduce((s, f) => s + 1 + contar(f.id), 0);
      total.set(id, n);
      return n;
    };
    for (const c of this.porId().values()) if (!this.chefe().has(c.id)) contar(c.id);
    return total;
  });
  private readonly alcadasDe = computed(() => {
    const mapa = new Map<number, AlcadaColaborador[]>();
    for (const a of this.dados()?.alcadas ?? []) mapa.set(a.idUsuario, [...(mapa.get(a.idUsuario) ?? []), a]);
    return mapa;
  });

  protected readonly abas = computed<Aba[]>(() => [
    { id: 'empresa', rotulo: 'Empresa', quantidade: this.porId().size },
    ...(this.dados()?.alcadas ? [{ id: 'alcadas', rotulo: 'Alçadas', quantidade: this.alcadasDe().size }] : []),
  ]);
  protected readonly opcoesFilial = computed(() =>
    opcoes(this.alcadas() ? (this.dados()?.alcadas ?? []).map(a => a.filial) : [...this.porId().values()].map(c => c.filial)));
  protected readonly opcoesDepartamento = computed(() =>
    opcoes(this.alcadas() ? (this.dados()?.alcadas ?? []).map(a => a.departamento) : [...this.porId().values()].map(c => c.departamento)));
  protected readonly temFiltro = computed(() => this.filiais().length > 0 || this.departamentos().length > 0);

  protected alcadasFiltradas(id: number): AlcadaColaborador[] {
    const f = this.filiais(), d = this.departamentos();
    return (this.alcadasDe().get(id) ?? []).filter(a => (!f.length || f.includes(a.filial)) && (!d.length || d.includes(a.departamento)));
  }

  protected readonly teto = computed(() => {
    const teto = new Map<number, number>();
    if (!this.alcadas()) return teto;
    for (const id of this.alcadasDe().keys()) {
      const lista = this.alcadasFiltradas(id);
      if (lista.length) teto.set(id, Math.max(...lista.map(a => a.valor)));
    }
    return teto;
  });
  protected readonly acimaDe = computed(() => {
    const acima = new Map<number, number>();
    for (const [id, valor] of this.teto()) {
      const chefe = this.ancestrais(id).find(a => this.teto().has(a));
      if (chefe !== undefined && valor > this.teto().get(chefe)!) acima.set(id, chefe);
    }
    return acima;
  });

  protected readonly visiveis = computed<Set<number> | null>(() => {
    let casam: number[] | null = null;
    if (this.alcadas()) casam = [...this.teto().keys()];
    else if (this.temFiltro()) {
      const f = this.filiais(), d = this.departamentos();
      casam = [...this.porId().values()].filter(c => (!f.length || f.includes(c.filial ?? '')) && (!d.length || d.includes(c.departamento ?? ''))).map(c => c.id);
    }
    if (casam === null) return null;
    const visiveis = new Set<number>();
    for (const id of casam) [id, ...this.ancestrais(id)].forEach(x => visiveis.add(x));
    return visiveis;
  });

  protected readonly raizes = computed(() => {
    const v = this.visiveis();
    return [...this.porId().values()]
      .filter(c => !this.chefe().has(c.id) && (v ? v.has(c.id) : (this.filhosDe().get(c.id)?.length ?? 0) > 0))
      .sort((a, b) => (this.total().get(b.id) ?? 0) - (this.total().get(a.id) ?? 0));
  });

  protected readonly resultados = computed(() => {
    const termo = normalizar(this.busca().trim());
    if (termo.length < 2) return [];
    return [...this.porId().values()]
      .filter(c => normalizar(`${c.nome} ${c.cargo ?? ''} ${c.departamento ?? ''}`).includes(termo))
      .slice(0, 8);
  });

  protected readonly pessoa = computed(() => {
    const id = this.selecionado();
    return id === null ? null : this.porId().get(id) ?? null;
  });

  async ngOnInit(): Promise<void> {
    try {
      const dados = await firstValueFrom(this.http.get<Organograma>(`${API}/organograma`));
      this.dados.set(dados);
      const abertos = new Set(this.raizes().map(r => r.id));
      this.ancestrais(dados.idUsuario).forEach(a => abertos.add(a));
      this.abertos.set(abertos);
      this.depois(() => this.ajustar(false));
    } catch {
      this.avisos.erro('Não foi possível carregar o organograma.');
    } finally {
      this.carregando.set(false);
    }
  }

  protected filhos(id: number): Colaborador[] {
    const v = this.visiveis();
    return (this.filhosDe().get(id) ?? []).filter(f => !v || v.has(f.id));
  }

  protected ramos(id: number): Colaborador[] {
    return this.filhos(id).filter(f => this.filhos(f.id).length > 0).sort((a, b) => (this.total().get(b.id) ?? 0) - (this.total().get(a.id) ?? 0));
  }

  protected folhas(id: number): Colaborador[] {
    return this.filhos(id).filter(f => this.filhos(f.id).length === 0).sort((a, b) => Number(b.eGestor) - Number(a.eGestor) || a.nome.localeCompare(b.nome));
  }

  protected colunas(n: number): number {
    return n <= 4 ? n : Math.ceil(n / Math.ceil(n / 4));
  }

  protected aberto(id: number): boolean {
    return this.visiveis() !== null || this.abertos().has(id);
  }

  protected classe(c: Colaborador): string {
    return !this.chefe().has(c.id) ? 'Diretoria' : c.eGestor ? 'Gestão' : 'Equipe';
  }

  protected nivel(c: Colaborador): number {
    return !this.chefe().has(c.id) ? 1 : c.eGestor ? 2 : 3;
  }

  protected nomeCurto(nome: string): string {
    const p = nome.trim().split(/\s+/);
    return p.length <= 2 ? nome : `${p[0]} ${p[p.length - 1]}`;
  }

  protected rotulo(c: Colaborador): string {
    if (this.alcadas()) {
      const teto = this.teto().get(c.id);
      return teto === undefined ? (c.cargo ?? '') : `Até ${formatarMoeda(teto)}`;
    }
    return c.cargo ?? '';
  }

  protected desde(data: string | null): string {
    if (!data) return '';
    const [ano, mes] = data.split('-');
    return ` · desde ${mes}/${ano}`;
  }

  protected chefeDe(id: number): Colaborador | null {
    const chefe = this.chefe().get(id);
    return chefe === undefined ? null : this.porId().get(chefe) ?? null;
  }

  protected tocar(c: Colaborador): void {
    if (this.arrasto?.moveu) return;
    this.selecionado.set(c.id);
    if (this.filhos(c.id).length && this.visiveis() === null) {
      this.abertos.update(s => {
        const n = new Set(s);
        if (n.has(c.id)) n.delete(c.id);
        else n.add(c.id);
        return n;
      });
    }
    this.depois(() => this.centrar(c.id));
  }

  protected revelar(id: number): void {
    this.busca.set('');
    if (this.visiveis() && !this.visiveis()!.has(id)) this.limparFiltros();
    this.abertos.update(s => new Set([...s, ...this.ancestrais(id)]));
    this.selecionado.set(id);
    this.depois(() => this.centrar(id, true));
  }

  protected trocarAba(aba: string): void {
    this.aba.set(aba);
    this.limparFiltros();
    this.selecionado.set(null);
    this.depois(() => this.ajustar(true));
  }

  protected limparFiltros(): void {
    this.filiais.set([]);
    this.departamentos.set([]);
  }

  protected aplicouFiltro(): void {
    this.depois(() => this.ajustar(true));
  }

  protected expandirTudo(): void {
    this.abertos.set(new Set(this.filhosDe().keys()));
    this.depois(() => this.ajustar(true));
  }

  protected recolher(): void {
    this.abertos.set(new Set(this.raizes().map(r => r.id)));
    this.selecionado.set(null);
    this.depois(() => this.ajustar(true));
  }

  protected irParaVoce(): void {
    const eu = this.eu();
    if (eu !== null && this.porId().has(eu)) this.revelar(eu);
  }

  protected mudarZoom(fator: number): void {
    const vp = this.vp()?.nativeElement;
    if (!vp) return;
    this.zoomEm(this.zoom() * fator, vp.clientWidth / 2, vp.clientHeight / 2, true);
  }

  protected rodar(evento: WheelEvent): void {
    evento.preventDefault();
    const vp = caixaSemZoom(this.vp()!.nativeElement);
    const z = zoomTela();
    this.zoomEm(this.zoom() * (evento.deltaY < 0 ? 1.1 : 1 / 1.1), evento.clientX / z - vp.left, evento.clientY / z - vp.top, false);
  }

  protected iniciarArrasto(evento: PointerEvent): void {
    if ((evento.pointerType === 'mouse' && evento.button !== 0) || (evento.target as HTMLElement).closest('.org-ctrl, .org-info')) return;
    const z = zoomTela();
    const x = evento.clientX / z;
    const y = evento.clientY / z;
    this.ponteiros.set(evento.pointerId, { x, y });
    if (this.ponteiros.size === 2) {
      const [a, b] = [...this.ponteiros.values()];
      const vp = caixaSemZoom(this.vp()!.nativeElement);
      const p = this.posicao();
      this.arrasto = null;
      this.pinca = {
        dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        zoom: this.zoom(),
        px: p.x,
        py: p.y,
        mx: (a.x + b.x) / 2 - vp.left,
        my: (a.y + b.y) / 2 - vp.top,
      };
      this.animando.set(false);
      this.arrastando.set(true);
      (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
      return;
    }
    if (this.ponteiros.size === 1) {
      const p = this.posicao();
      this.arrasto = { x, y, px: p.x, py: p.y, moveu: false };
    }
  }

  protected arrastar(evento: PointerEvent): void {
    if (!this.ponteiros.has(evento.pointerId)) return;
    const z = zoomTela();
    const x = evento.clientX / z;
    const y = evento.clientY / z;
    this.ponteiros.set(evento.pointerId, { x, y });
    if (this.ponteiros.size === 2 && this.pinca) {
      const [a, b] = [...this.ponteiros.values()];
      const vp = caixaSemZoom(this.vp()!.nativeElement);
      const dist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const novo = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, this.pinca.zoom * (dist / this.pinca.dist)));
      const mx = (a.x + b.x) / 2 - vp.left;
      const my = (a.y + b.y) / 2 - vp.top;
      const k = novo / this.pinca.zoom;
      this.zoom.set(novo);
      this.posicao.set({ x: mx - (this.pinca.mx - this.pinca.px) * k, y: my - (this.pinca.my - this.pinca.py) * k });
      return;
    }
    if (!this.arrasto) return;
    const dx = x - this.arrasto.x, dy = y - this.arrasto.y;
    if (!this.arrasto.moveu && Math.hypot(dx, dy) < 4) return;
    if (!this.arrasto.moveu) {
      this.arrasto.moveu = true;
      this.arrastando.set(true);
      (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
    }
    this.posicao.set({ x: this.arrasto.px + dx, y: this.arrasto.py + dy });
  }

  protected soltar(evento?: PointerEvent): void {
    if (evento) this.ponteiros.delete(evento.pointerId);
    if (this.ponteiros.size < 2) this.pinca = null;
    if (this.ponteiros.size === 1) {
      const [resto] = [...this.ponteiros.values()];
      const p = this.posicao();
      this.arrasto = { x: resto.x, y: resto.y, px: p.x, py: p.y, moveu: true };
      return;
    }
    const moveu = this.arrasto?.moveu;
    this.arrastando.set(false);
    if (moveu) setTimeout(() => (this.arrasto = null));
    else this.arrasto = null;
  }

  protected cliqueFundo(evento: MouseEvent): void {
    if (!this.arrasto?.moveu && !(evento.target as HTMLElement).closest('.org-no, .org-info, .org-ctrl')) this.selecionado.set(null);
  }

  protected telaCheia(): void {
    const vp = this.vp()?.nativeElement;
    if (!vp) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else vp.requestFullscreen?.().then(() => this.depois(() => this.ajustar(true)));
  }

  protected ajustar(animar: boolean): void {
    const vp = this.vp()?.nativeElement, mundo = this.mundo()?.nativeElement;
    if (!vp || !mundo) return;
    const w = mundo.offsetWidth, h = mundo.offsetHeight;
    if (!w || !h || !vp.clientWidth || !vp.clientHeight) return;
    const z = Math.min(1, Math.max(ZOOM_MIN, Math.min((vp.clientWidth - 48) / w, (vp.clientHeight - 48) / h)));
    if (!animar && vp.clientWidth < 600 && z < 0.65) {
      const focoId = this.eu() !== null && this.porId().has(this.eu()!) && vp.querySelector(`[data-id="${this.eu()!}"]`)
        ? this.eu()!
        : this.raizes()[0]?.id ?? null;
      if (focoId !== null) {
        this.mover({ x: 24, y: 24 }, 0.78, false);
        this.depois(() => this.centrar(focoId, false));
        return;
      }
    }
    this.mover({ x: Math.max(24, (vp.clientWidth - w * z) / 2), y: 24 }, z, animar);
  }

  private centrar(id: number, aproximar = false): void {
    const vp = this.vp()?.nativeElement;
    const el = vp?.querySelector(`[data-id="${id}"]`);
    if (!vp || !el) return;
    const v = caixaSemZoom(vp), r = caixaSemZoom(el), p = this.posicao(), z = this.zoom();
    const novo = aproximar ? Math.max(z, 1) : z;
    const mx = (r.left + r.width / 2 - v.left - p.x) / z, my = (r.top + r.height / 2 - v.top - p.y) / z;
    const largura = this.selecionado() !== null && v.width > 700 ? 340 : 0;
    this.mover({ x: (v.width - largura) / 2 - mx * novo, y: v.height * 0.3 - my * novo }, novo, true);
  }

  private zoomEm(alvo: number, px: number, py: number, animar: boolean): void {
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, alvo));
    const p = this.posicao(), k = z / this.zoom();
    this.mover({ x: px - (px - p.x) * k, y: py - (py - p.y) * k }, z, animar);
  }

  private mover(posicao: { x: number; y: number }, zoom: number, animar: boolean): void {
    this.animando.set(animar);
    this.posicao.set(posicao);
    this.zoom.set(zoom);
    if (animar) setTimeout(() => this.animando.set(false), 450);
  }

  private ancestrais(id: number): number[] {
    const lista: number[] = [];
    for (let a = this.chefe().get(id); a !== undefined && !lista.includes(a); a = this.chefe().get(a)) lista.push(a);
    return lista;
  }

  private depois(acao: () => void): void {
    afterNextRender(acao, { injector: this.injector });
  }
}
