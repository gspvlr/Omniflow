import { HttpClient } from '@angular/common/http';
import { Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../core/auth';
import { ConquistasPerfil, MedalhaPerfil, PostMural, previa } from '../core/insignias';
import { urlCapa } from '../core/perfil';
import { PreviaMedalha } from '../layout/previa-medalha';
import { formatarCnpj, formatarTelefone, iniciais } from './formatos';
import { Icone, NomeIcone } from './icone';
import { Medalha } from './medalha';

const MEDALHAS_NA_FICHA = 6;

export type TipoFicha = 'usuario' | 'departamento' | 'filial';

interface Alvo {
  tipo: TipoFicha;
  id: number;
}

interface Linha {
  icone: NomeIcone;
  rotulo: string;
  valor: string;
  link?: string;
  codigo?: boolean;
  alvo?: Alvo | null;
}

interface DadosFicha {
  titulo: string;
  subtitulo: string;
  foto: string | null;
  icone: NomeIcone | null;
  linhas: Linha[];
  equipe: { id: number; nome: string; cargo: string | null }[];
  medalhas: MedalhaPerfil[];
  capa: string | null;
}

function medalhasDoPerfil(r: { conquistas: string | null; ganhas: PostMural[] } | null): MedalhaPerfil[] {
  if (!r) return [];
  let p: Partial<ConquistasPerfil> | null = null;
  try {
    p = r.conquistas ? JSON.parse(r.conquistas) : null;
  } catch {}
  if (p?.mostrar === false) return [];
  if (Array.isArray(p?.destaque) && p!.destaque.length) return p!.destaque;
  return r.ganhas.map(g => previa({ chave: g.chave, nome: g.nome, raridade: g.raridade, categoria: g.categoria, icone: g.icone, texto: g.iconeTexto }, g.nivel, g.concedidaEm));
}

const ROTAS: Record<TipoFicha, string> = { usuario: 'usuarios', departamento: 'departamentos', filial: 'filiais' };
const cache = new Map<string, Promise<DadosFicha>>();
let serie = 0;

const alvo = (tipo: TipoFicha, id: number | null | undefined): Alvo | null => (id ? { tipo, id } : null);

function montar(tipo: TipoFicha, d: Record<string, any>): DadosFicha {
  const linhas: (Linha | false)[] =
    tipo === 'usuario' ? [
      !!d['email'] && { icone: 'email', rotulo: 'E-mail', valor: d['email'], link: `mailto:${d['email']}` },
      !!d['telefone'] && { icone: 'telefone', rotulo: 'Telefone', valor: formatarTelefone(d['telefone']), link: `tel:${d['telefone']}` },
      !!d['departamento'] && { icone: 'camadas', rotulo: 'Departamento', valor: d['departamento'], alvo: alvo('departamento', d['idDepartamento']) },
      !!d['filial'] && { icone: 'predio', rotulo: 'Filial', valor: d['filial'], alvo: alvo('filial', d['idFilial']) },
      { icone: 'usuarios', rotulo: 'Gestor imediato', valor: d['gestor'] || 'Sem gestor cadastrado', alvo: alvo('usuario', d['idGestor']) },
    ] : tipo === 'departamento' ? [
      !!d['centroCusto'] && { icone: 'etiqueta', rotulo: 'Centro de custo', valor: d['centroCusto'], codigo: true },
      { icone: 'usuario', rotulo: 'Responsável pelo departamento', valor: d['responsavel'] || 'Sem responsável cadastrado', alvo: alvo('usuario', d['idResponsavel']) },
    ] : [
      { icone: 'arquivo', rotulo: 'CNPJ', valor: formatarCnpj(d['cnpj']), codigo: true },
      !!d['telefone'] && { icone: 'telefone', rotulo: 'Telefone', valor: formatarTelefone(d['telefone']), link: `tel:${d['telefone']}` },
      !!d['cidade'] && { icone: 'mapa', rotulo: 'Cidade', valor: [d['cidade'], d['uf']].filter(Boolean).join('/') },
    ];
  return {
    titulo: d['nome'],
    subtitulo: tipo === 'usuario' ? [d['cargo'], d['ativo'] === false ? 'Inativo' : null].filter(Boolean).join(' · ') : tipo === 'departamento' ? d['sigla'] ?? 'Departamento' : d['razaoSocial'],
    foto: d['foto'] ?? null,
    icone: tipo === 'usuario' ? null : tipo === 'departamento' ? 'camadas' : 'predio',
    linhas: linhas.filter((l): l is Linha => !!l),
    equipe: d['equipe'] ?? [],
    medalhas: [],
    capa: null,
  };
}

@Component({
  selector: 'of-ficha',
  imports: [Icone, Medalha, PreviaMedalha],
  template: `
    <button type="button" class="fch-gatilho" aria-haspopup="dialog" [style.anchor-name]="ancora"
      (click)="alternar()" (pointerenter)="agendar($event)" (pointerleave)="soltar($event)"><ng-content /></button>
    <div #cartao popover="auto" class="fch" [style.position-anchor]="ancora" (pointerenter)="segurar($event)" (pointerleave)="soltar($event)" (toggle)="aoAlternar($event)">
      @if (dados(); as f) {
        @if (f.capa && !equipeAberta()) { <div class="fch-capa" [style.background-image]="'url(' + f.capa + ')'"></div> }
        <header class="fch-topo" [class.fch-topo-capa]="f.capa && !equipeAberta()">
          @if (trilha().length > 1 || equipeAberta()) {
            <button type="button" class="fch-voltar" aria-label="Voltar" (click)="voltar()"><of-icone nome="voltar" /></button>
          }
          @if (f.foto) { <img class="fch-avatar" [src]="f.foto" alt="" /> }
          @else if (f.icone) { <span class="fch-avatar"><of-icone [nome]="f.icone" /></span> }
          @else { <span class="fch-avatar fch-iniciais">{{ iniciais(f.titulo) }}</span> }
          <span class="fch-nome"><strong>{{ f.titulo }}</strong><small>{{ f.subtitulo }}</small></span>
          <button type="button" class="fch-fechar" aria-label="Fechar" (click)="fechar()"><of-icone nome="x" /></button>
        </header>
        @if (!equipeAberta() && f.medalhas.length) {
          <div class="fch-medalhas" aria-label="Conquistas">
            @for (m of todasMedalhas() ? f.medalhas : f.medalhas.slice(0, limite); track m.id) {
              <button type="button" class="fch-md" [attr.aria-label]="'Ver a medalha ' + m.nome" (mouseenter)="emFoco.set(m)" (focus)="emFoco.set(m)" (mouseleave)="emFoco.set(null)" (blur)="emFoco.set(null)" (click)="verMedalha(m)"><of-medalha [m]="m" [tamanho]="32" /></button>
            }
            @if (f.medalhas.length > limite) {
              <button type="button" class="fch-md-mais num" [attr.aria-expanded]="todasMedalhas()" [attr.aria-label]="todasMedalhas() ? 'Mostrar menos' : 'Mostrar todas'" (click)="todasMedalhas.set(!todasMedalhas())">{{ todasMedalhas() ? '−' : '+' + (f.medalhas.length - limite) }}</button>
            }
          </div>
          <p class="fch-md-nome" aria-live="polite">@if (emFoco(); as m) { <strong>{{ m.nome }}</strong> · {{ m.linha }} } @else { Conquistas · clique para ver em 3D }</p>
        }
        @if (!equipeAberta()) {
        <dl class="fch-linhas">
          @for (l of f.linhas; track $index) {
            <div>
              <dt><of-icone [nome]="l.icone" /></dt>
              <dd>
                <small>{{ l.rotulo }}</small>
                @if (l.alvo; as a) { <button type="button" class="fch-ir" (click)="ir(a)">{{ l.valor }} <of-icone nome="direita" /></button> }
                @else if (l.link) { <a [href]="l.link" [class.codigo]="l.codigo">{{ l.valor }}</a> }
                @else { <span [class.codigo]="l.codigo">{{ l.valor }}</span> }
              </dd>
            </div>
          }
          @if (f.equipe.length) {
            <div>
              <dt><of-icone nome="usuarios" /></dt>
              <dd>
                <small>Equipe</small>
                <button type="button" class="fch-ir" (click)="equipeAberta.set(true)">{{ f.equipe.length }} {{ f.equipe.length === 1 ? 'pessoa' : 'pessoas' }} <of-icone nome="direita" /></button>
              </dd>
            </div>
          }
        </dl>
        } @else {
          <div class="fch-equipe">
            <small>Equipe · {{ f.equipe.length }} {{ f.equipe.length === 1 ? 'pessoa' : 'pessoas' }}</small>
            <ul>
              @for (p of f.equipe; track p.id) {
                <li><button type="button" (click)="ir({ tipo: 'usuario', id: p.id })">
                  <span class="fch-mini">{{ iniciais(p.nome) }}</span>
                  <span class="fch-nome"><strong>{{ p.nome }}</strong><small>{{ p.cargo || 'Sem cargo' }}</small></span>
                  <of-icone nome="direita" />
                </button></li>
              }
            </ul>
          </div>
        }
      } @else if (falhou()) {
        <p class="fch-aviso">Não foi possível carregar estas informações.</p>
      } @else {
        <span class="fch-carregando" aria-label="Carregando"></span>
      }
    </div>
    @if (medalha(); as m) {
      <of-previa-medalha [m]="m" [quem]="dados()?.titulo ?? null" (fechado)="medalha.set(null)" />
    }
  `,
  styles: `
    :host { display: inline-block; max-width: 100%; vertical-align: bottom; }
    .fch-gatilho { display: block; max-width: calc(100% + 10px); margin: -2px -5px -4px; padding: 2px 5px 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; text-decoration: underline dotted var(--borda-forte); text-underline-offset: 4px; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .fch-gatilho:hover, .fch-gatilho:focus-visible { background: var(--ciano-fundo); color: var(--acao); }
    .fch { inset: auto; width: min(320px, calc(100vw / var(--zoom, 1) - 24px)); max-height: min(520px, calc(var(--vvh, 100dvh) - 24px)); margin: 8px 0; padding: 14px 16px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); color: var(--tinta); box-shadow: var(--sombra-elevada); overflow-y: auto; scrollbar-width: thin; position-area: bottom span-right; position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline; }
    .fch:popover-open { display: flex; flex-direction: column; gap: 12px; animation: fch-entrar var(--dur-pop) var(--curva) var(--atraso) backwards; }
    @supports not (position-area: bottom) { .fch { inset: 0; margin: auto; height: fit-content; } }
    .fch-fechar { display: none; width: 32px; height: 32px; flex: none; place-items: center; border: 0; border-radius: 8px; background: transparent; color: var(--tinta-2); font-size: 16px; cursor: pointer; }
    .fch-fechar:hover { background: var(--hover); color: var(--tinta); }
    @media (max-width: 600px) { .fch { position-area: none; inset: 0; margin: auto; height: fit-content; } .fch-fechar { display: grid; } }
    .fch-topo { display: flex; align-items: center; gap: 12px; }
    .fch-capa { flex: none; aspect-ratio: 7 / 2; margin: -14px -16px -12px; background: var(--neutro-fundo) center / cover no-repeat; }
    .fch-topo-capa { align-items: flex-end; }
    .fch-topo-capa .fch-avatar { width: 56px; height: 56px; margin-top: -20px; border: 3px solid var(--superficie-elevada); }
    .fch-voltar { width: 30px; height: 30px; flex: none; display: grid; place-items: center; margin-right: -4px; border: 1px solid var(--borda-forte); border-radius: 50%; background: transparent; color: var(--tinta-2); font-size: 14px; cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva), border-color var(--t-2) var(--curva); }
    .fch-voltar:hover { border-color: var(--acao); background: var(--ciano-fundo); color: var(--acao); }
    .fch-avatar { width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: 50%; object-fit: cover; background: var(--ciano-fundo); color: var(--acao); font-size: 19px; }
    .fch-iniciais { font-size: 15.5px; font-weight: 700; }
    .fch-nome { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.3; text-align: left; }
    .fch-nome strong { font-size: 15.5px; font-weight: 650; overflow-wrap: anywhere; }
    .fch-nome small { font-size: 13.5px; color: var(--tinta-2); }
    .fch-linhas { display: flex; flex-direction: column; gap: 10px; margin: 0; padding-top: 12px; border-top: 1px solid var(--borda); }
    .fch-linhas div { display: flex; align-items: flex-start; gap: 10px; }
    .fch-linhas dt { width: 28px; height: 28px; flex: none; display: grid; place-items: center; border-radius: 8px; background: var(--neutro-fundo); color: var(--acao); font-size: 14px; }
    .fch-linhas dd { min-width: 0; margin: 0; display: flex; flex-direction: column; align-items: flex-start; line-height: 1.3; font-size: 14.5px; font-weight: 500; overflow-wrap: anywhere; }
    .fch-linhas small, .fch-equipe > small { font-size: 12.5px; font-weight: 400; color: var(--tinta-2); }
    .fch-ir { display: inline-flex; align-items: center; gap: 4px; margin: 0 -5px; padding: 1px 5px; border: 0; border-radius: 6px; background: transparent; color: var(--acao); font: inherit; font-weight: 600; text-align: left; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .fch-ir:hover { background: var(--ciano-fundo); }
    .fch-ir of-icone { font-size: 12px; }
    .fch-equipe { display: flex; flex-direction: column; gap: 6px; padding-top: 12px; border-top: 1px solid var(--borda); }
    .fch-equipe ul { display: flex; flex-direction: column; gap: 2px; margin: 0 -6px; padding: 0; list-style: none; }
    .fch-equipe button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 6px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .fch-equipe button:hover { background: var(--hover); }
    .fch-equipe button > of-icone { font-size: 12px; color: var(--tinta-2); }
    .fch-equipe strong { font-size: 14.5px; font-weight: 600; }
    .fch-equipe .fch-nome small { font-size: 12.5px; }
    .fch-mini { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--ciano-fundo); color: var(--acao); font-size: 12px; font-weight: 700; }
    .fch-medalhas { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .fch-md { display: grid; place-items: center; padding: 2px; border: 0; border-radius: 50%; background: transparent; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .fch-md:hover { background: var(--hover); }
    .fch-md-nome { margin: -6px 0 0; overflow: hidden; color: var(--tinta-2); font-size: 12.5px; white-space: nowrap; text-overflow: ellipsis; }
    .fch-md-nome strong { color: var(--tinta); font-weight: 600; }
    .fch-md-mais { height: 26px; min-width: 32px; padding: 0 8px; border: 1px solid var(--borda-forte); border-radius: 99px; background: var(--superficie-solida); color: var(--tinta-2); font: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer; transition: border-color var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .fch-md-mais:hover { border-color: var(--acao); color: var(--acao); }
    .fch-aviso { font-size: 14px; color: var(--tinta-2); }
    .fch-carregando { height: 96px; border-radius: 10px; background: var(--neutro-fundo); }
    @keyframes fch-entrar { from { opacity: 0; transform: translateY(-4px) scale(.97); } }
    @media (prefers-reduced-motion: reduce) { .fch:popover-open { animation: none; } }
  `,
})
export class Ficha {
  readonly tipo = input.required<TipoFicha>();
  readonly id = input.required<number>();
  private readonly http = inject(HttpClient);
  private readonly cartao = viewChild.required<ElementRef<HTMLElement>>('cartao');
  protected readonly ancora = `--fch-${++serie}`;
  protected readonly iniciais = iniciais;
  protected readonly trilha = signal<Alvo[]>([]);
  private readonly carregadas = signal(new Map<string, DadosFicha>());
  private readonly atual = computed(() => this.trilha().at(-1) ?? null);
  protected readonly dados = computed(() => {
    const a = this.atual();
    return a ? this.carregadas().get(`${a.tipo}/${a.id}`) ?? null : null;
  });
  protected readonly falhou = signal(false);
  protected readonly equipeAberta = signal(false);
  protected readonly todasMedalhas = signal(false);
  protected readonly medalha = signal<MedalhaPerfil | null>(null);
  protected readonly emFoco = signal<MedalhaPerfil | null>(null);
  protected readonly limite = MEDALHAS_NA_FICHA;
  private fixada = false;
  private espera = 0;

  protected agendar(e?: PointerEvent): void {
    if (e?.pointerType === 'touch') return;
    clearTimeout(this.espera);
    if (!this.aberta()) this.espera = window.setTimeout(() => this.abrir(), 350);
  }

  protected soltar(e?: PointerEvent): void {
    if (e?.pointerType === 'touch') return;
    clearTimeout(this.espera);
    if (this.aberta() && !this.fixada) this.espera = window.setTimeout(() => this.fechar(), 250);
  }

  protected segurar(e?: PointerEvent): void {
    if (e?.pointerType === 'touch') return;
    clearTimeout(this.espera);
  }

  protected alternar(): void {
    clearTimeout(this.espera);
    if (this.aberta() && this.fixada) {
      this.fechar();
      return;
    }
    this.fixada = true;
    this.abrir();
  }

  protected aoAlternar(evento: Event): void {
    if ((evento as ToggleEvent).newState === 'closed') this.fixada = false;
  }

  protected ir(destino: Alvo): void {
    this.fixada = true;
    this.equipeAberta.set(false);
    this.trilha.update(t => [...t, destino]);
    this.carregar(destino);
  }

  protected voltar(): void {
    this.falhou.set(false);
    if (this.equipeAberta()) {
      this.equipeAberta.set(false);
      return;
    }
    this.trilha.update(t => t.slice(0, -1));
  }

  protected verMedalha(m: MedalhaPerfil): void {
    this.fechar();
    this.medalha.set(m);
  }

  private aberta(): boolean {
    return this.cartao().nativeElement.matches(':popover-open');
  }

  private abrir(): void {
    if (this.aberta()) return;
    const inicio = { tipo: this.tipo(), id: this.id() };
    this.trilha.set([inicio]);
    this.equipeAberta.set(false);
    this.todasMedalhas.set(false);
    this.cartao().nativeElement.showPopover();
    this.carregar(inicio);
  }

  private carregar(a: Alvo): void {
    const chave = `${a.tipo}/${a.id}`;
    this.falhou.set(false);
    if (!cache.has(chave)) {
      const medalhas = a.tipo === 'usuario'
        ? firstValueFrom(this.http.get<{ conquistas: string | null; ganhas: PostMural[]; capa: string | null }>(`${API}/insignias/usuario/${a.id}`))
          .then(r => ({ medalhas: medalhasDoPerfil(r), capa: urlCapa(r.capa) })).catch(() => ({ medalhas: [], capa: urlCapa(null) }))
        : Promise.resolve({ medalhas: [], capa: null });
      cache.set(chave, Promise.all([firstValueFrom(this.http.get<Record<string, any>>(`${API}/geral/${ROTAS[a.tipo]}/${a.id}`)), medalhas])
        .then(([d, m]) => ({ ...montar(a.tipo, d), ...m })));
    }
    cache.get(chave)!.then(d => this.carregadas.update(m => new Map(m).set(chave, d))).catch(() => {
      cache.delete(chave);
      this.falhou.set(true);
    });
  }

  protected fechar(): void {
    if (this.aberta()) this.cartao().nativeElement.hidePopover();
  }
}
