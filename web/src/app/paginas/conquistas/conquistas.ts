import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { AvisosService } from '../../core/avisos';
import { Insignia, InsigniasService, NIVEIS, RARIDADES } from '../../core/insignias';
import { Cabecalho } from '../../shared/cabecalho';
import { Carregando } from '../../shared/carregando';
import { Icone } from '../../shared/icone';
import { Abas } from '../../shared/lista';
import { Medalha } from '../../shared/medalha';
import { Painel } from '../../shared/painel';


@Component({
  selector: 'of-conquistas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Cabecalho, Abas, Medalha, Painel, Icone, Carregando, DatePipe],
  template: `
    <section class="cqt surgir">
      <of-cabecalho titulo="Minhas conquistas" />
      <div class="cqt-resumo">
        <div class="cqt-num"><b class="num">{{ conquistadas().length }}</b><span>conquistadas</span></div>
        <div class="cqt-num"><b class="num">{{ emAndamento().length }}</b><span>em andamento</span></div>
        <div class="cqt-num"><b class="num">{{ aDescobrir().length }}</b><span>a descobrir</span></div>
        <div class="cqt-faixa" aria-label="Últimas conquistas">
          @for (i of conquistadas().slice(0, 6); track i.chave) {
            <button type="button" class="cqt-mini" [attr.data-dica]="i.nome" (click)="aberta.set(i)"><of-medalha [insignia]="i" [tamanho]="40" [mostrarNivel]="false" /></button>
          } @empty { <span class="cqt-vazio-faixa">Sua primeira insígnia está a um pedido de distância.</span> }
        </div>
      </div>

      <div class="cqt-painel vidro">
        <of-abas rotulo="Filtrar insígnias" [abas]="abas()" [(ativa)]="filtro" />
        @if (!servico.carregada()) {
          <of-carregando [lista]="true" />
        } @else {
          <div class="cqt-grade">
            @for (i of visiveis(); track i.chave; let n = $index) {
              <button type="button" class="cqt-card" [class.cqt-ganha]="i.conquistada" [style.--i]="n" (click)="aberta.set(i)">
                @if (i.nova) { <span class="selo selo-lavanda cqt-nova">Nova</span> }
                <of-medalha [insignia]="i" [tamanho]="68" />
                <strong>{{ i.nome }}</strong>
                @if (i.conquistada) {
                  <small>{{ i.concedidaEm | date: 'dd/MM/yyyy' }}</small>
                } @else if (i.pista) {
                  <small class="cqt-pista"><of-icone nome="lupa" /> Pista</small>
                } @else if (i.revelacao === 's') {
                  <small class="cqt-pista"><of-icone nome="cadeado" /> Secreta</small>
                } @else {
                  <span class="cqt-trilho"><span [style.width.%]="progresso(i)"></span></span>
                  <small class="num">{{ quanto(i.valor) }} de {{ quanto(i.alvo) }}</small>
                }
                <span class="cqt-pontos" aria-hidden="true">
                  @if (i.niveis && i.niveis.length > 1) { @for (n of [1, 2, 3]; track n) { <i [class.cqt-ponto-on]="i.nivel >= n" [class]="'cqt-p' + n"></i> } }
                </span>
              </button>
            } @empty {
              <p class="cqt-vazio">Nenhuma insígnia aqui ainda.</p>
            }
          </div>
        }
      </div>
    </section>

    <of-painel rotulo="Insígnia" [aberto]="!!aberta()" [estreito]="true" (fechado)="aberta.set(null)">
      @if (aberta(); as i) {
        <div class="cqt-det">
          <div class="cqt-vitrine"><of-medalha [insignia]="i" [tamanho]="132" /></div>
          <span class="cqt-rar">{{ raridades[i.raridade] }}@if (i.conquistada && i.nivel > 0) { · {{ niveis[i.nivel] }} }</span>
          <h2>{{ i.nome }}</h2>
          @if (i.conquistada) { <p class="cqt-quando">Conquistada em {{ i.concedidaEm | date: "dd/MM/yyyy 'às' HH:mm" }}</p> }
          @if (i.porque) { <p class="cqt-porque">{{ i.porque }}</p> }
          <h3>{{ i.pista ? 'Pista' : 'Como ganhar' }}</h3>
          <p>{{ i.pista ?? i.regra ?? 'Ninguém sabe ainda. Continue usando o Omniflow.' }}</p>
          @if (i.valor !== null && i.niveis) {
            <h3>Evolução</h3>
            <ol class="cqt-escada">
              @for (alvo of i.niveis; track $index) {
                <li [class.cqt-feito]="(i.valor ?? 0) >= alvo">
                  <span class="cqt-degrau cqt-p{{ i.niveis.length > 1 ? $index + 1 : 3 }}">{{ i.niveis.length > 1 ? niveis[$index + 1] : 'Meta' }}</span>
                  <span>a partir de <b class="num">{{ quanto(alvo) }}</b> {{ i.unidade }}</span>
                  @if ((i.valor ?? 0) >= alvo) { <of-icone nome="check" /> }
                </li>
              }
            </ol>
            <p class="cqt-agora">Você está em <b class="num">{{ quanto(i.valor) }}</b> {{ i.unidade }}</p>
          }
        </div>
      }
    </of-painel>
  `,
  styles: `
    :host { flex: 1; min-height: 0; display: flex; }
    .cqt { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
    .cqt-resumo { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .cqt-num { display: flex; align-items: baseline; gap: 6px; padding: 10px 16px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-solida); }
    .cqt-num b { font-size: 22px; font-weight: 700; color: var(--acao); }
    .cqt-num span { color: var(--tinta-2); font-size: 13.5px; }
    .cqt-faixa { display: flex; align-items: center; gap: 4px; margin-left: auto; }
    .cqt-mini { padding: 2px; border: 0; background: transparent; cursor: pointer; transition: translate var(--t-2) var(--curva); }
    .cqt-mini:hover { translate: 0 -3px; }
    .cqt-vazio-faixa { color: var(--tinta-2); font-size: 13.5px; }
    .cqt-painel { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; padding: 14px; border-radius: 16px; }
    .cqt-grade { flex: 1; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); align-content: start; gap: 12px; padding: 2px; }
    .cqt-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 16px 12px 12px; border: 1px solid var(--borda); border-radius: 14px; background: var(--superficie-solida); color: var(--tinta); font: inherit; text-align: center; cursor: pointer; transition: border-color var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva), translate var(--t-2) var(--curva); animation: cqt-entrar .4s var(--curva) backwards; animation-delay: calc(var(--i, 0) * 30ms); }
    .cqt-card:hover { border-color: var(--borda-forte); box-shadow: var(--sombra); translate: 0 -2px; }
    .cqt-card strong { margin-top: 6px; font-size: 14px; font-weight: 600; line-height: 1.25; }
    .cqt-card small { font-size: 12.5px; color: var(--tinta-2); }
    .cqt-card:not(.cqt-ganha) strong { color: var(--tinta-2); }
    .cqt-nova { position: absolute; top: 8px; right: 8px; }
    .cqt-pista { display: inline-flex; align-items: center; gap: 4px; }
    .cqt-trilho { width: 80%; height: 5px; border-radius: 99px; background: var(--neutro-fundo); overflow: hidden; }
    .cqt-trilho span { display: block; height: 100%; border-radius: inherit; background: var(--primario); }
    .cqt-pontos { display: flex; gap: 4px; min-height: 7px; }
    .cqt-pontos i { width: 7px; height: 7px; border-radius: 50%; background: var(--neutro-fundo); }
    .cqt-p1 { --tom: color-mix(in srgb, var(--atencao) 55%, var(--erro)); }
    .cqt-p2 { --tom: var(--tinta-2); }
    .cqt-p3 { --tom: var(--atencao); }
    .cqt-pontos i.cqt-ponto-on { background: var(--tom); }
    .cqt-vazio { grid-column: 1 / -1; padding: 40px; color: var(--tinta-2); text-align: center; }
    @keyframes cqt-entrar { from { opacity: 0; translate: 0 6px; } }

    .cqt-det { display: flex; flex-direction: column; gap: 8px; padding: 4px 4px 20px; }
    .cqt-vitrine { display: grid; place-items: center; padding: 28px 0 22px; border-radius: 16px; background: radial-gradient(circle at 50% 45%, var(--ciano-fundo), transparent 70%); }
    .cqt-vitrine of-medalha { animation: cqt-girar .9s var(--curva) backwards; }
    @keyframes cqt-girar { from { opacity: 0; transform: perspective(500px) rotateY(-180deg) scale(.85); } }
    .cqt-rar { font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); text-align: center; }
    .cqt-det h2 { margin: 0; font-size: 20px; font-weight: 650; text-align: center; }
    .cqt-quando { margin: 0; color: var(--tinta-2); font-size: 13.5px; text-align: center; }
    .cqt-porque { margin: 4px 0 0; padding: 10px 12px; border-radius: 10px; background: var(--neutro-fundo); font-size: 14px; }
    .cqt-det h3 { margin: 12px 0 0; font-size: 12.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cqt-det p { margin: 0; line-height: 1.45; }
    .cqt-escada { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .cqt-escada li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--borda); border-radius: 10px; color: var(--tinta-2); font-size: 14px; }
    .cqt-escada li.cqt-feito { color: var(--tinta); }
    .cqt-escada of-icone { margin-left: auto; color: var(--sucesso); }
    .cqt-degrau { min-width: 58px; padding: 2px 8px; border-radius: 6px; background: color-mix(in srgb, var(--tom) 16%, transparent); color: color-mix(in srgb, var(--tom) 80%, var(--tinta)); font-size: 12.5px; font-weight: 700; text-align: center; }
    .cqt-agora { color: var(--tinta-2); font-size: 13.5px; }
    @media (max-width: 600px) { .cqt-faixa { display: none; } .cqt-grade { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (prefers-reduced-motion: reduce) { .cqt-card, .cqt-vitrine of-medalha { animation: none; } }
  `,
})
export class Conquistas implements OnInit {
  protected readonly servico = inject(InsigniasService);
  private readonly avisos = inject(AvisosService);
  protected readonly raridades = RARIDADES;
  protected readonly niveis = NIVEIS;
  protected readonly filtro = signal('todas');
  protected readonly aberta = signal<Insignia | null>(null);

  protected readonly conquistadas = this.servico.conquistadas;
  protected readonly emAndamento = computed(() => this.servico.lista().filter(i => !i.conquistada && i.revelacao === 'v'));
  protected readonly aDescobrir = computed(() => this.servico.lista().filter(i => !i.conquistada && i.revelacao !== 'v'));
  protected readonly abas = computed(() => [
    { id: 'todas', rotulo: 'Todas', quantidade: this.servico.lista().length },
    { id: 'conquistadas', rotulo: 'Conquistadas', quantidade: this.conquistadas().length },
    { id: 'andamento', rotulo: 'Em andamento', quantidade: this.emAndamento().length },
    { id: 'descobrir', rotulo: 'A descobrir', quantidade: this.aDescobrir().length },
  ]);
  protected readonly visiveis = computed(() => {
    switch (this.filtro()) {
      case 'conquistadas': return this.conquistadas();
      case 'andamento': return this.emAndamento();
      case 'descobrir': return this.aDescobrir();
      default: return [...this.conquistadas(), ...this.emAndamento(), ...this.aDescobrir()];
    }
  });

  ngOnInit(): void {
    this.servico.carregar().catch(e => this.avisos.erro(e));
  }

  protected progresso(i: Insignia): number {
    return Math.min(100, ((i.valor ?? 0) / Math.max(1, i.alvo)) * 100);
  }

  protected quanto(v: number | null): string {
    return (v ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  }
}
