import { HttpClient } from '@angular/common/http';
import { Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../core/auth';
import { formatarCnpj, formatarTelefone, iniciais } from './formatos';
import { Icone, NomeIcone } from './icone';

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
}

const ROTAS: Record<TipoFicha, string> = { usuario: 'usuarios', departamento: 'departamentos', filial: 'filiais' };
const cache = new Map<string, Promise<DadosFicha>>();
let serie = 0;

const alvo = (tipo: TipoFicha, id: number | null | undefined): Alvo | null => (id ? { tipo, id } : null);

function montar(tipo: TipoFicha, d: Record<string, any>): DadosFicha {
  const linhas: (Linha | false)[] =
    tipo === 'usuario' ? [
      !!d['email'] && { icone: 'email', rotulo: 'E-mail', valor: d['email'], link: `mailto:${d['email']}` },
      !!d['celular'] && { icone: 'telefone', rotulo: 'Celular', valor: formatarTelefone(d['celular']), link: `tel:${d['celular']}` },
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
    subtitulo: tipo === 'usuario' ? d['cargo'] ?? '' : tipo === 'departamento' ? d['sigla'] ?? 'Departamento' : d['razaoSocial'],
    foto: d['foto'] ?? null,
    icone: tipo === 'usuario' ? null : tipo === 'departamento' ? 'camadas' : 'predio',
    linhas: linhas.filter((l): l is Linha => !!l),
    equipe: d['equipe'] ?? [],
  };
}

@Component({
  selector: 'of-ficha',
  imports: [Icone],
  template: `
    <button type="button" class="fch-gatilho" aria-haspopup="dialog" [style.anchor-name]="ancora"
      (click)="alternar()" (mouseenter)="agendar()" (mouseleave)="soltar()"><ng-content /></button>
    <div #cartao popover="auto" class="fch" [style.position-anchor]="ancora" (mouseenter)="segurar()" (mouseleave)="soltar()" (toggle)="aoAlternar($event)">
      @if (dados(); as f) {
        <header class="fch-topo">
          @if (trilha().length > 1 || equipeAberta()) {
            <button type="button" class="fch-voltar" aria-label="Voltar" (click)="voltar()"><of-icone nome="voltar" /></button>
          }
          @if (f.foto) { <img class="fch-avatar" [src]="f.foto" alt="" /> }
          @else if (f.icone) { <span class="fch-avatar"><of-icone [nome]="f.icone" /></span> }
          @else { <span class="fch-avatar fch-iniciais">{{ iniciais(f.titulo) }}</span> }
          <span class="fch-nome"><strong>{{ f.titulo }}</strong><small>{{ f.subtitulo }}</small></span>
        </header>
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
  `,
  styles: `
    :host { display: inline-block; max-width: 100%; vertical-align: bottom; }
    .fch-gatilho { display: block; max-width: calc(100% + 10px); margin: -2px -5px -4px; padding: 2px 5px 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; text-decoration: underline dotted var(--borda-forte); text-underline-offset: 4px; transition: background .15s var(--curva), color .15s var(--curva); }
    .fch-gatilho:hover, .fch-gatilho:focus-visible { background: var(--ciano-fundo); color: var(--acao); }
    .fch { inset: auto; width: 320px; max-height: min(520px, 80vh); margin: 8px 0; padding: 14px 16px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); color: var(--tinta); box-shadow: var(--sombra-elevada); overflow-y: auto; scrollbar-width: thin; position-area: bottom span-right; position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline; }
    .fch:popover-open { display: flex; flex-direction: column; gap: 12px; animation: fch-entrar .16s cubic-bezier(.2, .8, .3, 1) both; }
    @supports not (position-area: bottom) { .fch { inset: 0; margin: auto; height: fit-content; } }
    .fch-topo { display: flex; align-items: center; gap: 12px; }
    .fch-voltar { width: 30px; height: 30px; flex: none; display: grid; place-items: center; margin-right: -4px; border: 1px solid var(--borda-forte); border-radius: 50%; background: transparent; color: var(--tinta-2); font-size: 14px; cursor: pointer; transition: background .15s var(--curva), color .15s var(--curva), border-color .15s var(--curva); }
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
    .fch-ir { display: inline-flex; align-items: center; gap: 4px; margin: 0 -5px; padding: 1px 5px; border: 0; border-radius: 6px; background: transparent; color: var(--acao); font: inherit; font-weight: 600; text-align: left; cursor: pointer; transition: background .15s var(--curva); }
    .fch-ir:hover { background: var(--ciano-fundo); }
    .fch-ir of-icone { font-size: 12px; }
    .fch-equipe { display: flex; flex-direction: column; gap: 6px; padding-top: 12px; border-top: 1px solid var(--borda); }
    .fch-equipe ul { display: flex; flex-direction: column; gap: 2px; margin: 0 -6px; padding: 0; list-style: none; }
    .fch-equipe button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 6px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; cursor: pointer; transition: background .15s var(--curva); }
    .fch-equipe button:hover { background: var(--hover); }
    .fch-equipe button > of-icone { font-size: 12px; color: var(--tinta-2); }
    .fch-equipe strong { font-size: 14.5px; font-weight: 600; }
    .fch-equipe .fch-nome small { font-size: 12.5px; }
    .fch-mini { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--ciano-fundo); color: var(--acao); font-size: 12px; font-weight: 700; }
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
  private fixada = false;
  private espera = 0;

  protected agendar(): void {
    clearTimeout(this.espera);
    if (!this.aberta()) this.espera = window.setTimeout(() => this.abrir(), 350);
  }

  protected soltar(): void {
    clearTimeout(this.espera);
    if (this.aberta() && !this.fixada) this.espera = window.setTimeout(() => this.fechar(), 250);
  }

  protected segurar(): void {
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

  private aberta(): boolean {
    return this.cartao().nativeElement.matches(':popover-open');
  }

  private abrir(): void {
    if (this.aberta()) return;
    const inicio = { tipo: this.tipo(), id: this.id() };
    this.trilha.set([inicio]);
    this.equipeAberta.set(false);
    this.cartao().nativeElement.showPopover();
    this.carregar(inicio);
  }

  private carregar(a: Alvo): void {
    const chave = `${a.tipo}/${a.id}`;
    this.falhou.set(false);
    if (!cache.has(chave)) {
      cache.set(chave, firstValueFrom(this.http.get<Record<string, any>>(`${API}/geral/${ROTAS[a.tipo]}/${a.id}`)).then(d => montar(a.tipo, d)));
    }
    cache.get(chave)!.then(d => this.carregadas.update(m => new Map(m).set(chave, d))).catch(() => {
      cache.delete(chave);
      this.falhou.set(true);
    });
  }

  private fechar(): void {
    if (this.aberta()) this.cartao().nativeElement.hidePopover();
  }
}
