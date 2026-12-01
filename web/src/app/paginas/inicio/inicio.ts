import { NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ApplicationRef, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API, AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { FavoritosService, Pendencia } from '../../core/favoritos';
import { SolicitacaoResumo } from '../../core/modelos';
import { PreferenciasService } from '../../core/preferencias';
import { Atalhos } from '../../shared/atalhos';
import { formatarMoeda } from '../../shared/formatos';
import { Icone, iconeModulo, NomeIcone } from '../../shared/icone';
import { Painel } from '../../shared/painel';
import { numeroOc, numeroSc, SeloSituacao } from '../../shared/situacoes';
import { prazoDe } from '../solicitacoes/apresentacao';
import { Bloco, encaixar, limitar, linhasDe, PADRAO, PORCHAVE, resolver, validar, Widget, WIDGETS } from './catalogo';

interface OrdemResumo {
  id: number;
  numero: number;
  situacao: string;
  idSolicitacao: number;
  numeroSolicitacao: number;
  titulo: string;
  fornecedor: string;
  idSolicitante: number;
  valorTotal: number;
  dataEmissao: string;
}

const CHAVE = 'inicio.v1';
const ABERTAS = ['R', 'C', 'Q', 'S', 'E', 'A'];
const DIA = 86400000;
const CURVA = 'cubic-bezier(.32, .32, .2, 1)';
const limite = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function iso(data: Date): string {
  return data.toLocaleDateString('sv-SE');
}

function diasAte(data: string): number {
  const [a, m, d] = data.slice(0, 10).split('-').map(Number);
  const hoje = new Date();
  return Math.round((new Date(a, m - 1, d).getTime() - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()).getTime()) / DIA);
}

@Component({
  selector: 'of-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, Painel, Atalhos, SeloSituacao, NgTemplateOutlet],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly favoritos = inject(FavoritosService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly preferencias = inject(PreferenciasService);
  private readonly app = inject(ApplicationRef);

  protected readonly widgets = WIDGETS;
  protected readonly grupos = ['Números', 'Listas', 'Gráficos'] as const;
  protected readonly moeda = formatarMoeda;
  protected readonly numeroSc = numeroSc;
  protected readonly numeroOc = numeroOc;
  protected readonly info = (chave: string) => PORCHAVE.get(chave)!;
  private readonly iconesPorModulo = computed(() => new Map(this.auth.menu().flatMap(g => g.itens).map(i => [i.idModulo, i.icone])));

  protected readonly layout = signal<Bloco[]>(PADRAO);
  protected readonly linhas = computed(() => Math.max(3, linhasDe(this.layout())));
  private historico: Bloco[][] = [];
  protected readonly podeDesfazer = signal(false);
  protected readonly escopo = signal<'minhas' | 'todas'>('todas');
  protected readonly catalogoAberto = signal(false);
  protected readonly atalhosAbertos = signal(false);
  protected readonly menuAberto = signal(false);
  protected readonly menuBloco = signal<string | null>(null);
  protected readonly arrastando = signal<string | null>(null);
  protected readonly redimensionando = signal<string | null>(null);
  private ocupado = false;
  protected readonly agora = signal(new Date());
  protected readonly horaInicial = this.agora().toLocaleTimeString('pt-BR');
  private readonly relogio = viewChild<ElementRef<HTMLElement>>('relogio');
  private readonly clima = signal<{ temperatura: number; codigo: number; dia: boolean } | null>(null);
  protected readonly temperatura = computed(() => this.clima()?.temperatura ?? null);
  protected readonly condicao = computed(() => {
    const c = this.clima();
    if (!c) return { icone: this.periodo() === 'noite' ? 'lua' : 'sol', rotulo: '' };
    if (c.codigo >= 51 && !(c.codigo >= 71 && c.codigo <= 77) && c.codigo !== 85 && c.codigo !== 86) return { icone: 'chuva', rotulo: 'Chuva' };
    if (c.codigo >= 2) return { icone: 'nuvem', rotulo: 'Nublado' };
    return { icone: c.dia ? 'sol' : 'lua', rotulo: 'Céu limpo' };
  });
  protected readonly carregando = signal(true);

  private readonly solicitacoes = signal<SolicitacaoResumo[]>([]);
  private readonly ordens = signal<OrdemResumo[]>([]);
  protected readonly pendencias = signal<Pendencia[] | null>(null);
  private readonly orcamentos = signal(new Map<number, number>());

  protected readonly primeiroNome = computed(() => (this.auth.usuario()?.nome ?? '').trim().split(/\s+/)[0]);
  private readonly dia = computed(() => iso(this.agora()));
  protected readonly hoje = computed(() => {
    this.dia();
    return new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()).replace(/^./, c => c.toUpperCase());
  });
  protected readonly periodo = computed(() => {
    const hora = this.agora().getHours();
    return hora < 12 ? 'manha' : hora < 18 ? 'tarde' : 'noite';
  });
  protected readonly saudacao = computed(() => ({ manha: 'Bom dia', tarde: 'Boa tarde', noite: 'Boa noite' })[this.periodo()]);
  protected readonly noPainel = computed(() => new Set(this.layout().map(b => b.chave)));

  private readonly eu = computed(() => this.auth.usuario()?.id ?? 0);
  protected readonly veOutros = computed(() => this.solicitacoes().some(s => s.idSolicitante !== this.eu()));
  private readonly visiveis = computed(() => (this.escopo() === 'minhas' ? this.solicitacoes().filter(s => s.idSolicitante === this.eu()) : this.solicitacoes()));
  private readonly ordensVisiveis = computed(() => (this.escopo() === 'minhas' ? this.ordens().filter(o => o.idSolicitante === this.eu()) : this.ordens()));
  private readonly abertas = computed(() => this.visiveis().filter(s => ABERTAS.includes(s.situacao)));

  protected readonly kpiAbertas = computed(() => ({
    total: this.abertas().length,
    urgentes: this.abertas().filter(s => s.prioridade === 'URGENTE' || s.prioridade === 'ALTA').length,
  }));
  protected readonly kpiAprovacao = computed(() => {
    const lista = this.visiveis().filter(s => s.situacao === 'E');
    return { total: lista.length, valor: lista.reduce((soma, s) => soma + (s.valorEscolhido ?? 0), 0) };
  });
  protected readonly kpiAtrasadas = computed(() => {
    const lista = this.abertas().filter(s => prazoDe(s)?.atrasada);
    return { total: lista.length, pior: lista.length ? Math.max(...lista.map(s => -diasAte(s.dataNecessidade))) : 0 };
  });
  protected readonly kpiComprado = computed(() => {
    const agora = new Date();
    const mes = iso(agora).slice(0, 7);
    const anterior = iso(new Date(agora.getFullYear(), agora.getMonth() - 1, 1)).slice(0, 7);
    const validas = this.ordensVisiveis().filter(o => o.situacao !== 'X');
    const soma = (m: string) => validas.filter(o => o.dataEmissao.startsWith(m)).reduce((t, o) => t + o.valorTotal, 0);
    const total = soma(mes);
    const antes = soma(anterior);
    return { total, ordens: validas.filter(o => o.dataEmissao.startsWith(mes)).length, variacao: antes ? Math.round(((total - antes) / antes) * 100) : null };
  });
  protected readonly prazosSemana = computed(() =>
    this.abertas()
      .map(s => ({ s, dias: diasAte(s.dataNecessidade) }))
      .filter(x => x.dias <= 7)
      .sort((a, b) => a.dias - b.dias)
      .slice(0, 20));
  protected readonly ultimas = computed(() => [...this.visiveis()].sort((a, b) => b.dataCriacao.localeCompare(a.dataCriacao)).slice(0, 20));
  protected readonly ultimasOrdens = computed(() => [...this.ordensVisiveis()].sort((a, b) => b.dataEmissao.localeCompare(a.dataEmissao)).slice(0, 20));
  protected readonly listaAprovacao = computed(() => this.visiveis().filter(s => s.situacao === 'E').slice(0, 20));
  protected readonly listaAtrasadas = computed(() => this.abertas().filter(s => prazoDe(s)?.atrasada).slice(0, 20));
  protected readonly etapas = computed(() => {
    const lista = this.visiveis();
    const conta = (...s: string[]) => lista.filter(x => s.includes(x.situacao)).length;
    const etapas = [
      { rotulo: 'Rascunho', n: conta('R'), url: '/solicitacoes?visao=rascunhos' },
      { rotulo: 'Cotação', n: conta('C', 'Q'), url: '/solicitacoes?visao=andamento' },
      { rotulo: 'Escolha', n: conta('S'), url: '/solicitacoes?visao=decidir' },
      { rotulo: 'Aprovação', n: conta('E'), url: '/solicitacoes?visao=andamento' },
      { rotulo: 'Aprovada', n: conta('A'), url: '/solicitacoes?visao=andamento' },
      { rotulo: 'OC emitida', n: conta('O'), url: '/solicitacoes?visao=encerradas' },
    ];
    const maior = Math.max(1, ...etapas.map(e => e.n));
    return etapas.map(e => ({ ...e, largura: (e.n / maior) * 100 }));
  });
  private readonly ordensDoMes = computed(() => {
    const mes = iso(new Date()).slice(0, 7);
    return this.ordensVisiveis().filter(o => o.situacao !== 'X' && o.dataEmissao.startsWith(mes));
  });
  protected readonly porDepartamento = computed(() => {
    const deptos = new Map(this.solicitacoes().map(s => [s.id, { id: s.idDepartamento, nome: s.departamento }]));
    const somas = new Map<number, { nome: string; total: number }>();
    for (const o of this.ordensDoMes()) {
      const d = deptos.get(o.idSolicitacao);
      if (!d) continue;
      somas.set(d.id, { nome: d.nome, total: (somas.get(d.id)?.total ?? 0) + o.valorTotal });
    }
    const lista = [...somas.entries()].map(([id, v]) => ({ id, ...v, orcamento: this.orcamentos().get(id) ?? null })).sort((a, b) => b.total - a.total).slice(0, 6);
    const maior = Math.max(1, ...lista.map(l => Math.max(l.total, l.orcamento ?? 0)));
    return lista.map(l => ({ ...l, largura: (l.total / maior) * 100, marca: l.orcamento ? (l.orcamento / maior) * 100 : null, estourou: !!l.orcamento && l.total > l.orcamento }));
  });
  protected readonly porFornecedor = computed(() => {
    const somas = new Map<string, number>();
    for (const o of this.ordensDoMes()) somas.set(o.fornecedor, (somas.get(o.fornecedor) ?? 0) + o.valorTotal);
    const lista = [...somas.entries()].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total).slice(0, 6);
    const maior = Math.max(1, ...lista.map(l => l.total));
    return lista.map(l => ({ ...l, largura: (l.total / maior) * 100 }));
  });
  protected readonly calendario = computed(() => {
    const agora = new Date();
    const inicio = new Date(agora.getFullYear(), agora.getMonth(), 1);
    const primeiro = new Date(inicio.getTime() - ((inicio.getDay() + 6) % 7) * DIA);
    const porDia = new Map<string, number>();
    for (const s of this.abertas()) porDia.set(s.dataNecessidade.slice(0, 10), (porDia.get(s.dataNecessidade.slice(0, 10)) ?? 0) + 1);
    const hoje = iso(agora);
    return {
      mes: new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(agora).replace(/^./, c => c.toUpperCase()),
      dias: Array.from({ length: 42 }, (_, i) => {
        const data = new Date(primeiro.getFullYear(), primeiro.getMonth(), primeiro.getDate() + i);
        const chave = iso(data);
        return { chave, dia: data.getDate(), doMes: data.getMonth() === agora.getMonth(), hoje: chave === hoje, n: porDia.get(chave) ?? 0, passado: chave < hoje };
      }),
    };
  });

  constructor() {
    let ultimaHora = this.agora().getHours();
    let ultimoDia = this.agora().getDate();
    const relogio = setInterval(() => {
      const agora = new Date();
      const el = this.relogio()?.nativeElement;
      if (el) el.textContent = agora.toLocaleTimeString('pt-BR');
      if (agora.getHours() !== ultimaHora || agora.getDate() !== ultimoDia) {
        ultimaHora = agora.getHours();
        ultimoDia = agora.getDate();
        this.agora.set(agora);
      }
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(relogio));
  }

  private carregarClima(): void {
    navigator.geolocation?.getCurrentPosition(async posicao => {
      try {
        const { latitude, longitude } = posicao.coords;
        const resposta = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude.toFixed(2)}&longitude=${longitude.toFixed(2)}&current=temperature_2m,weather_code,is_day`);
        const { current } = await resposta.json();
        this.clima.set({ temperatura: Math.round(current.temperature_2m), codigo: current.weather_code, dia: !!current.is_day });
      } catch {}
    }, () => {}, { maximumAge: 3600000, timeout: 8000 });
  }

  async ngOnInit(): Promise<void> {
    this.carregarClima();
    this.preferencias.lerJson<Bloco[]>(CHAVE).then(salvo => {
      const layout = validar(salvo);
      if (layout) this.layout.set(layout);
    });
    this.favoritos.carregar().catch(() => {});
    this.favoritos.pendencias().then(p => this.pendencias.set(p)).catch(() => this.pendencias.set([]));
    firstValueFrom(this.http.get<{ id: number; orcamentoMensal: number }[]>(`${API}/inicio/orcamentos`)).then(lista => this.orcamentos.set(new Map(lista.map(d => [d.id, d.orcamentoMensal])))).catch(() => {});
    const [solicitacoes, ordens] = await Promise.allSettled([
      firstValueFrom(this.http.get<SolicitacaoResumo[]>(`${API}/solicitacoes`, { params: { todas: true } })),
      firstValueFrom(this.http.get<OrdemResumo[]>(`${API}/ordens`)),
    ]);
    if (solicitacoes.status === 'fulfilled') this.solicitacoes.set(solicitacoes.value);
    else this.avisos.erro(solicitacoes.reason);
    if (ordens.status === 'fulfilled') this.ordens.set(ordens.value);
    this.carregando.set(false);
  }

  protected iconeFavorito(idModulo: number): NomeIcone {
    return iconeModulo(this.iconesPorModulo().get(idModulo));
  }

  protected ir(url: string): void {
    this.router.navigateByUrl(url);
  }

  protected abrirSolicitacao(id: number): void {
    this.router.navigate(['/solicitacoes'], { queryParams: { visao: 'todas', sc: id } });
  }

  protected adicionar(w: Widget): void {
    if (this.noPainel().has(w.chave)) return;
    this.mudar([...this.layout(), encaixar(this.layout(), { chave: w.chave, largura: w.largura, altura: w.altura })]);
    this.avisos.sucesso(`“${w.titulo}” entrou no painel`);
  }

  protected remover(chave: string): void {
    this.menuBloco.set(null);
    this.mudar(resolver(this.layout().filter(b => b.chave !== chave)));
    this.avisos.info(`“${this.info(chave).titulo}” saiu do painel`, { rotulo: 'Desfazer', executar: () => this.desfazer() });
  }

  private medir(el: HTMLElement, b: Bloco) {
    const grade = el.parentElement!;
    const vao = parseFloat(getComputedStyle(grade).columnGap) || 0;
    const caixa = el.getBoundingClientRect();
    return { grade, vao, caixa, linha: (caixa.height - (b.altura - 1) * vao) / b.altura, coluna: (caixa.width - (b.largura - 1) * vao) / b.largura };
  }

  private acompanhar(mover: (e: PointerEvent) => void, fim: () => void): void {
    this.ocupado = true;
    const encerrar = () => {
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', encerrar);
      removeEventListener('pointercancel', encerrar);
      this.ocupado = false;
      fim();
    };
    addEventListener('pointermove', mover);
    addEventListener('pointerup', encerrar);
    addEventListener('pointercancel', encerrar);
  }

  protected iniciarRedim(evento: PointerEvent, b: Bloco, modo: 'x' | 'y' | 'xy'): void {
    if (evento.button !== 0 || this.ocupado) return;
    evento.preventDefault();
    const el = (evento.currentTarget as HTMLElement).closest<HTMLElement>('.ini-bloco')!;
    const { grade, vao, caixa, linha, coluna } = this.medir(el, b);
    const passoX = coluna + vao;
    const passoY = linha + vao;
    const maximo = 12 - b.x;
    const base = this.layout();
    const x0 = evento.clientX;
    const y0 = evento.clientY;
    grade.style.setProperty('--linha', `${linha}px`);
    this.historico.push(this.layout());
    this.podeDesfazer.set(true);
    this.redimensionando.set(b.chave);
    const previa = (largura: number, altura: number) => {
      el.style.setProperty('--gw', `${largura * passoX - vao}px`);
      el.style.setProperty('--gh', `${altura * passoY - vao}px`);
    };
    previa(b.largura, b.altura);
    this.acompanhar(e => {
      const w = modo === 'y' ? caixa.width : limite(caixa.width + e.clientX - x0, 2 * passoX - vao, maximo * passoX - vao);
      const h = modo === 'x' ? caixa.height : limite(caixa.height + e.clientY - y0, linha, 6 * passoY - vao);
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      const novo = limitar((w + vao) / passoX, (h + vao) / passoY);
      const atual = this.layout().find(x => x.chave === b.chave)!;
      if (atual.largura === novo.largura && atual.altura === novo.altura) return;
      previa(novo.largura, novo.altura);
      this.animar(() => this.layout.set(resolver(base, { ...b, ...novo })), b.chave);
    }, () => {
      this.animar(() => {
        el.style.width = el.style.height = '';
        el.style.removeProperty('--gw');
        el.style.removeProperty('--gh');
        grade.style.removeProperty('--linha');
        this.redimensionando.set(null);
      });
      this.preferencias.gravar(CHAVE, this.layout());
    });
  }
  protected redimTeclado(evento: KeyboardEvent, b: Bloco): void {
    const dx = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
    const dy = evento.key === 'ArrowDown' ? 1 : evento.key === 'ArrowUp' ? -1 : 0;
    if (!dx && !dy) return;
    evento.preventDefault();
    const novo = limitar(Math.min(12 - b.x, b.largura + dx), b.altura + dy);
    if (novo.largura === b.largura && novo.altura === b.altura) return;
    this.mudar(resolver(this.layout(), { ...b, ...novo }));
  }

  protected restaurar(): void {
    this.menuAberto.set(false);
    this.mudar(PADRAO);
    this.avisos.info('Painel voltou ao padrão', { rotulo: 'Desfazer', executar: () => this.desfazer() });
  }

  protected desfazer(): void {
    this.menuAberto.set(false);
    const anterior = this.historico.pop();
    this.podeDesfazer.set(this.historico.length > 0);
    if (!anterior) return;
    this.animar(() => this.layout.set(anterior));
    this.preferencias.gravar(CHAVE, anterior);
  }

  protected iniciarArrasto(evento: PointerEvent, b: Bloco): void {
    if (evento.button !== 0 || this.ocupado || (evento.target as HTMLElement).closest('.ini-bloco-menu')) return;
    const chave = b.chave;
    const el = (evento.currentTarget as HTMLElement).closest<HTMLElement>('.ini-bloco')!;
    const x0 = evento.clientX;
    const y0 = evento.clientY;
    let ativo = false;
    let offX = 0;
    let offY = 0;
    let dx = 0;
    let dy = 0;
    let passoX = 0;
    let passoY = 0;
    let grade = el.parentElement!;
    const base = this.layout();
    const seguir = (e: PointerEvent) => {
      const c = el.getBoundingClientRect();
      dx = e.clientX - offX - (c.left - dx);
      dy = e.clientY - offY - (c.top - dy);
      el.style.setProperty('--dx', `${dx}px`);
      el.style.setProperty('--dy', `${dy}px`);
    };
    this.acompanhar(e => {
      if (!ativo) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < 5) return;
        ativo = true;
        const { vao, caixa, linha, coluna } = this.medir(el, b);
        passoX = coluna + vao;
        passoY = linha + vao;
        offX = x0 - caixa.left;
        offY = y0 - caixa.top;
        grade.style.setProperty('--linha', `${linha}px`);
        this.historico.push(this.layout());
        this.podeDesfazer.set(true);
        this.arrastando.set(chave);
        this.app.tick();
      }
      seguir(e);
      const area = grade.getBoundingClientRect();
      const x = limite(Math.round((e.clientX - offX - area.left) / passoX), 0, 12 - b.largura);
      const y = Math.max(0, Math.round((e.clientY - offY - area.top + grade.scrollTop) / passoY));
      const novo = resolver(base, { ...b, x, y });
      if (JSON.stringify(novo) === JSON.stringify(this.layout())) return;
      this.animar(() => this.layout.set(novo), chave);
      seguir(e);
    }, () => {
      if (!ativo) return;
      this.animar(() => {
        el.style.removeProperty('--dx');
        el.style.removeProperty('--dy');
        grade.style.removeProperty('--linha');
        this.arrastando.set(null);
      });
      this.preferencias.gravar(CHAVE, this.layout());
    });
  }
  protected moverTeclado(evento: KeyboardEvent, b: Bloco): void {
    const dx = evento.key === 'ArrowRight' ? 1 : evento.key === 'ArrowLeft' ? -1 : 0;
    const dy = evento.key === 'ArrowDown' ? 1 : evento.key === 'ArrowUp' ? -1 : 0;
    if (!dx && !dy) return;
    evento.preventDefault();
    this.mudar(resolver(this.layout(), { ...b, x: limite(b.x + dx, 0, 12 - b.largura), y: Math.max(0, b.y + dy) }));
  }

  private mudar(novo: Bloco[]): void {
    this.historico.push(this.layout());
    if (this.historico.length > 30) this.historico.shift();
    this.podeDesfazer.set(true);
    this.animar(() => this.layout.set(novo));
    this.preferencias.gravar(CHAVE, novo);
  }

  private animar(aplicar: () => void, fora?: string): void {
    const blocos = () => [...document.querySelectorAll<HTMLElement>('.ini-grade > [data-bloco]')].filter(e => e.dataset['bloco'] !== fora);
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('sem-animacao');
    const antes = new Map(parado ? [] : blocos().map(e => [e.dataset['bloco']!, e.getBoundingClientRect()]));
    aplicar();
    this.app.tick();
    if (parado) return;
    for (const e of blocos()) {
      const a = antes.get(e.dataset['bloco']!);
      if (!a) continue;
      e.getAnimations().forEach(x => x.cancel());
      const d = e.getBoundingClientRect();
      if (Math.abs(a.left - d.left) < 1 && Math.abs(a.top - d.top) < 1 && Math.abs(a.width - d.width) < 1 && Math.abs(a.height - d.height) < 1) continue;
      e.animate([
        { translate: `${a.left - d.left}px ${a.top - d.top}px`, width: `${a.width}px`, height: `${a.height}px` },
        { translate: '0 0', width: `${d.width}px`, height: `${d.height}px` },
      ], { duration: 340, easing: CURVA });
    }
  }
}
