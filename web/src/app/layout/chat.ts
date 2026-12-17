import { HttpClient } from '@angular/common/http';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API, AuthService } from '../core/auth';
import { AparenciaService, zoomTela, telaSemZoom } from '../core/aparencia';
import { AvisosService } from '../core/avisos';
import { comoPessoa, PessoasService } from '../core/pessoas';
import { PreferenciasService } from '../core/preferencias';
import { ConversaSolicitacao } from '../paginas/solicitacoes/conversa';
import { BuscaPessoa, Pessoa } from '../shared/busca-pessoa';
import { contem } from '../shared/filtros/filtros';
import { iniciais } from '../shared/formatos';
import { Icone } from '../shared/icone';

type Tipo = 'D' | 'G' | 'S';
type Tamanho = 'pequeno' | 'grande' | 'cheio';
type Filtro = 'tudo' | 'naoLidas' | 'grupos' | 'diretas' | 'solicitacoes';
type Modo = 'lista' | 'nova' | 'grupo';

interface ChatResumo {
  tipo: Tipo;
  id: number;
  titulo: string;
  idAutorUltima: number | null;
  autorUltima: string | null;
  ultimaMensagem: string | null;
  data: string;
  naoLidas: number;
}

interface Preferencia {
  tamanho: Tamanho;
  x: number | null;
  y: number | null;
}

const CHAVE = 'chat.v1';
const INTERVALO = 8000;
const MEDIDAS: Record<Exclude<Tamanho, 'cheio'>, { largura: number; altura: number }> = {
  pequeno: { largura: 380, altura: 560 },
  grande: { largura: 1150, altura: 780 },
};
const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: 'tudo', rotulo: 'Tudo' },
  { id: 'naoLidas', rotulo: 'Não lidas' },
  { id: 'grupos', rotulo: 'Grupos' },
  { id: 'diretas', rotulo: 'Diretas' },
  { id: 'solicitacoes', rotulo: 'Solicitações' },
];

@Component({
  selector: 'of-chat',
  imports: [Icone, BuscaPessoa, ConversaSolicitacao],
  template: `
    @if (!aberto()) {
      <button type="button" class="cht-botao" aria-label="Abrir o chat" data-dica="Chat" (click)="abrir()">
        <of-icone nome="conversa" />
        @if (totalNaoLidas() > 0) { <span class="cht-contador num" aria-label="mensagens não lidas">{{ totalNaoLidas() > 99 ? '99+' : totalNaoLidas() }}</span> }
      </button>
    } @else {
      <section class="cht" role="dialog" aria-label="Chat" [class.cht-pequeno]="umaColuna()" [class.cht-cheio]="cheio()" [class.cht-saindo]="saindo()" [class.cht-movendo]="movendo()"
        [style.left.px]="caixa().x" [style.top.px]="caixa().y" [style.width.px]="caixa().largura" [style.height.px]="caixa().altura"
        (keydown.escape)="teclaEsc($event)">
        <header class="cht-topo" (pointerdown)="pegar($event)">
          @if (umaColuna() && (ativa() || modo() !== 'lista')) {
            <button type="button" class="cht-icone" aria-label="Voltar às conversas" (click)="voltar()"><of-icone nome="esquerda" /></button>
          }
          <strong class="cht-titulo">{{ umaColuna() && ativa() ? ativa()!.titulo : 'Chat' }}</strong>
          @if (umaColuna() && ativa()?.tipo === 'S') {
            <button type="button" class="cht-icone" aria-label="Abrir solicitação" data-dica="Abrir solicitação" (click)="abrirSolicitacao(ativa()!.id)"><of-icone nome="seta" /></button>
          }
          @if (!telaCheiaAuto()) {
            @if (tamanho() !== 'cheio') {
              <button type="button" class="cht-icone" [attr.aria-label]="tamanho() === 'pequeno' ? 'Aumentar o chat' : 'Diminuir o chat'"
                [attr.data-dica]="tamanho() === 'pequeno' ? 'Aumentar' : 'Diminuir'" (click)="trocarTamanho(tamanho() === 'pequeno' ? 'grande' : 'pequeno')"><of-icone nome="monitor" /></button>
            }
            <button type="button" class="cht-icone" [attr.aria-label]="tamanho() === 'cheio' ? 'Sair da tela cheia' : 'Tela cheia'"
              [attr.data-dica]="tamanho() === 'cheio' ? 'Sair da tela cheia' : 'Tela cheia'" (click)="trocarTamanho(tamanho() === 'cheio' ? 'grande' : 'cheio')">
              <of-icone [nome]="tamanho() === 'cheio' ? 'recolher-tela' : 'expandir'" />
            </button>
          }
          <button type="button" class="cht-icone" aria-label="Fechar o chat" data-dica="Fechar" (click)="fechar()"><of-icone nome="x" /></button>
        </header>

        <div class="cht-corpo">
          @if (!umaColuna() || (!ativa() && modo() === 'lista')) {
            <aside class="cht-lista">
              <div class="cht-lista-topo">
                @if (!umaColuna()) { <h2>Conversas</h2> }
                <div class="cht-busca-linha">
                  <label class="cht-busca">
                    <of-icone nome="lupa" />
                    <input type="search" placeholder="Pesquisar conversa" aria-label="Pesquisar conversa" [value]="busca()" (input)="busca.set($any($event.target).value)" />
                  </label>
                  <span class="cht-mais-ancora">
                    <button type="button" class="cht-novo" aria-label="Nova conversa ou grupo" [attr.aria-expanded]="menuNovo()" (click)="menuNovo.set(!menuNovo())"><of-icone nome="mais" /></button>
                    @if (menuNovo()) {
                      <span class="cht-fora" aria-hidden="true" (click)="menuNovo.set(false)"></span>
                      <span class="cht-menu pop-entrar" role="menu">
                        <button type="button" role="menuitem" (click)="iniciar('nova')"><of-icone nome="conversa" /> Nova conversa</button>
                        <button type="button" role="menuitem" (click)="iniciar('grupo')"><of-icone nome="usuarios" /> Novo grupo</button>
                      </span>
                    }
                  </span>
                </div>
                <div class="cht-chips" role="radiogroup" aria-label="Filtrar conversas">
                  @for (f of filtros; track f.id) {
                    <button type="button" role="radio" class="cht-chip" [class.cht-chip-ativo]="filtro() === f.id" [attr.aria-checked]="filtro() === f.id" (click)="filtro.set(f.id)">{{ f.rotulo }}</button>
                  }
                </div>
              </div>
              <ul class="cht-itens">
                @for (c of visiveis(); track c.tipo + c.id) {
                  <li>
                    <button type="button" class="cht-item" [class.cht-item-ativo]="ativa()?.tipo === c.tipo && ativa()?.id === c.id" (click)="abrirConversa(c)">
                      <span class="cht-avatar" [class.cht-avatar-sc]="c.tipo === 'S'" [class.cht-avatar-grupo]="c.tipo === 'G'" aria-hidden="true">
                        @if (c.tipo === 'S') { <of-icone nome="carrinho" /> } @else if (c.tipo === 'G') { <of-icone nome="usuarios" /> } @else { {{ iniciais(c.titulo) }} }
                      </span>
                      <span class="cht-item-texto">
                        <span class="cht-item-linha"><b>{{ c.titulo }}</b><time class="num">{{ quando(c.data) }}</time></span>
                        <span class="cht-item-linha">
                          <small>{{ previa(c) }}</small>
                          @if (c.naoLidas > 0) { <span class="cht-badge num" [attr.aria-label]="c.naoLidas + ' não lidas'">{{ c.naoLidas }}</span> }
                        </span>
                      </span>
                    </button>
                  </li>
                } @empty {
                  <li class="cht-vazio-lista">{{ carregado() ? (busca() || filtro() !== 'tudo' ? 'Nenhuma conversa encontrada.' : 'Nenhuma conversa ainda. Use o + para começar.') : 'Carregando…' }}</li>
                }
              </ul>
            </aside>
          }

          @if (!umaColuna() || ativa() || modo() !== 'lista') {
            <div class="cht-principal">
              @if (modo() === 'nova') {
                <div class="cht-form">
                  <h3>Nova conversa</h3>
                  <p>Escolha com quem falar. Se já houver uma conversa entre vocês, ela abre.</p>
                  <of-busca-pessoa rotulo="Pessoa" placeholder="Digite o nome" [pessoas]="pessoasOutras()" [valor]="null" (valorChange)="conversarCom($event)" />
                  <div class="cht-form-acoes"><button type="button" class="btn btn-fantasma" (click)="modo.set('lista')">Cancelar</button></div>
                </div>
              } @else if (modo() === 'grupo') {
                <div class="cht-form">
                  <h3>Novo grupo</h3>
                  <label class="campo obrigatorio"><span>Nome do grupo</span><input type="text" maxlength="80" placeholder="Ex.: Compras do RH" [value]="nomeGrupo()" (input)="nomeGrupo.set($any($event.target).value)" /></label>
                  <div class="campo obrigatorio"><span>Pessoas</span>
                    @for (k of [membros().length]; track k) {
                      <of-busca-pessoa rotulo="Adicionar pessoa" placeholder="Digite para adicionar" [pessoas]="pessoasLivres()" [valor]="null" (valorChange)="adicionarAoGrupo($event)" />
                    }
                  </div>
                  @if (membros().length) {
                    <ul class="cht-membros">
                      @for (p of membros(); track p.id) {
                        <li><span class="cht-avatar" aria-hidden="true">{{ iniciais(p.nome) }}</span>{{ p.nome }}
                          <button type="button" class="cht-icone" [attr.aria-label]="'Tirar ' + p.nome + ' do grupo'" (click)="tirarDoGrupo(p.id)"><of-icone nome="x" /></button></li>
                      }
                    </ul>
                  }
                  <div class="cht-form-acoes">
                    <button type="button" class="btn btn-fantasma" (click)="modo.set('lista')">Cancelar</button>
                    <button type="button" class="btn btn-primario" [disabled]="criando() || !nomeGrupo().trim() || membros().length === 0" (click)="criarGrupo()"><of-icone nome="check" /> Criar grupo</button>
                  </div>
                </div>
              } @else if (ativa(); as a) {
                @if (!umaColuna()) {
                  <div class="cht-conversa-topo">
                    <strong>{{ a.titulo }}</strong>
                    @if (a.tipo === 'S') { <button type="button" class="btn" (click)="abrirSolicitacao(a.id)"><of-icone nome="seta" /> Abrir solicitação</button> }
                  </div>
                }
                <div class="cht-conversa">
                  <of-conversa [idSolicitacao]="a.id" [rota]="a.tipo === 'S' ? 'solicitacoes' : 'chat'" [visivel]="true" [aviso]="aviso(a.tipo)" (naoLidas)="atualizarLista()" />
                </div>
              } @else {
                <div class="cht-boas-vindas">
                  <span class="cht-boas-icone"><of-icone nome="conversa" /></span>
                  <strong>Chat do Omniflow</strong>
                  <span>Converse com um colega, com um grupo ou dentro de uma solicitação.</span>
                  <div class="cht-atalhos">
                    <button type="button" (click)="iniciar('nova')"><span><of-icone nome="conversa" /></span>Nova conversa</button>
                    <button type="button" (click)="iniciar('grupo')"><span><of-icone nome="usuarios" /></span>Novo grupo</button>
                    <button type="button" (click)="filtro.set('solicitacoes')"><span><of-icone nome="carrinho" /></span>Solicitações</button>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </section>
    }
  `,
  styles: `
    :host { display: contents; }
    .cht-botao { position: fixed; z-index: 55; right: 22px; bottom: 84px; width: 54px; height: 54px; display: grid; place-items: center; border: 0; border-radius: 50%; background: var(--primario); color: var(--primario-texto); font-size: 21px; box-shadow: var(--sombra-elevada); cursor: pointer; animation: cht-botao-entrar var(--t-3) var(--curva) backwards; transition: background var(--t-2) var(--curva), transform var(--t-2) var(--curva), box-shadow var(--t-2) var(--curva); }
    @media (max-width: 900px) { .cht-botao { display: none; } }
    @media (min-width: 901px) { :host-context(.menu-direita) .cht-botao { right: auto; left: 22px; } }
    .cht-botao:hover { background: var(--primario-hover); transform: translateY(-2px) scale(1.04); box-shadow: 0 14px 30px -12px rgba(0, 0, 0, .45); }
    .cht-botao:active { transform: scale(.94); transition-duration: .15s; }
    .cht-contador { position: absolute; top: -3px; right: -3px; min-width: 22px; height: 22px; padding: 0 6px; display: grid; place-items: center; border: 2px solid var(--fundo); border-radius: 999px; background: var(--erro); color: var(--primario-texto); font-size: 12px; font-weight: 700; animation: cht-contador .32s cubic-bezier(.34, 1.4, .64, 1) backwards; }
    .cht { position: fixed; z-index: 70; display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--borda-forte); border-radius: 16px; background: var(--superficie-solida); color: var(--tinta); box-shadow: var(--sombra-elevada); animation: cht-entrar var(--t-3) var(--curva) backwards; transform-origin: bottom right; transition: left var(--t-3) var(--curva), top var(--t-3) var(--curva), width var(--t-3) var(--curva), height var(--t-3) var(--curva), border-radius var(--t-3) var(--curva); }
    .cht > * { animation: cht-conteudo var(--t-3) var(--curva) .08s backwards; }
    .cht-movendo { transition: none; }
    .cht-saindo { animation: cht-sair .18s var(--curva) forwards; pointer-events: none; }
    .cht-cheio { border: 0; border-radius: 0; }
    .cht-topo { flex: none; display: flex; align-items: center; gap: 4px; min-height: 52px; padding: 8px 10px 8px 16px; border-bottom: 1px solid var(--borda); cursor: grab; user-select: none; touch-action: none; }
    .cht-cheio .cht-topo { cursor: default; padding-top: max(8px, env(safe-area-inset-top)); padding-left: max(12px, env(safe-area-inset-left)); padding-right: max(10px, env(safe-area-inset-right)); }
    .cht-titulo { flex: 1; min-width: 0; font-size: 16px; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cht-icone { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border: 0; border-radius: 9px; background: transparent; color: var(--tinta-2); font-size: 15px; cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .cht-icone:hover { background: var(--hover); color: var(--tinta); }
    .cht-corpo { flex: 1; min-height: 0; display: flex; }
    .cht-lista { width: 360px; flex: none; min-height: 0; display: flex; flex-direction: column; border-right: 1px solid var(--borda); }
    .cht-pequeno .cht-lista { width: 100%; border-right: 0; }
    .cht-lista-topo { flex: none; display: flex; flex-direction: column; gap: 10px; padding: 14px 14px 12px; border-bottom: 1px solid var(--borda); }
    .cht-lista-topo h2 { margin: 0; font-size: 18px; font-weight: 650; }
    .cht-busca-linha { display: flex; gap: 8px; }
    .cht-busca { flex: 1; min-width: 0; height: 38px; display: flex; align-items: center; gap: 8px; padding: 0 12px; border: 1px solid var(--borda-forte); border-radius: 10px; background: var(--campo-fundo); color: var(--tinta-2); }
    .cht-busca:focus-within { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .cht-busca input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--tinta); font: inherit; }
    .cht-mais-ancora { position: relative; }
    .cht-novo { width: 38px; height: 38px; display: grid; place-items: center; border: 0; border-radius: 10px; background: var(--primario); color: var(--primario-texto); font-size: 16px; cursor: pointer; }
    .cht-fora { position: fixed; inset: 0; z-index: 1; }
    .cht-menu { position: absolute; z-index: 2; right: 0; top: calc(100% + 6px); width: 200px; display: flex; flex-direction: column; padding: 4px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); }
    .cht-menu button { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; }
    .cht-menu button:hover { background: var(--hover); }
    .cht-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .cht-chip { height: 28px; padding: 0 11px; border: 1px solid var(--borda-forte); border-radius: 999px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva), border-color var(--t-2) var(--curva); }
    .cht-chip:hover { color: var(--tinta); }
    .cht-chip-ativo { border-color: var(--acao); background: var(--ciano-fundo); color: var(--acao); }
    .cht-itens { flex: 1; min-height: 0; margin: 0; padding: 6px; list-style: none; overflow-y: auto; scrollbar-width: thin; }
    .cht-item { width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px; border: 0; border-radius: 10px; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .cht-item:hover, .cht-item-ativo { background: var(--hover); }
    .cht-avatar { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--ciano-fundo); color: var(--acao); font-size: 14px; font-weight: 700; }
    .cht-avatar-grupo { background: var(--neutro-fundo); color: var(--tinta-2); }
    .cht-avatar-sc { border-radius: 11px; background: var(--neutro-fundo); color: var(--tinta-2); }
    .cht-item-texto { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .cht-item-linha { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .cht-item-linha b { flex: 1; min-width: 0; font-size: 14.5px; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cht-item-linha time { flex: none; font-size: 12.5px; color: var(--tinta-2); }
    .cht-item-linha small { flex: 1; min-width: 0; font-size: 13.5px; color: var(--tinta-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cht-badge { flex: none; min-width: 20px; height: 20px; padding: 0 6px; display: grid; place-items: center; border-radius: 999px; background: var(--primario); color: var(--primario-texto); font-size: 12px; font-weight: 700; }
    .cht-vazio-lista { padding: 24px 12px; text-align: center; font-size: 14px; color: var(--tinta-2); }
    .cht-principal { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
    .cht-conversa-topo { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 16px; border-bottom: 1px solid var(--borda); }
    .cht-conversa-topo strong { font-size: 15.5px; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cht-conversa { flex: 1; min-height: 0; display: flex; padding: 0 16px 12px; }
    @media (max-width: 640px) { .cht-conversa { padding: 0 6px max(6px, env(safe-area-inset-bottom)); } .cht-lista-topo { padding: 10px 12px; } }
    .cht-conversa of-conversa { flex: 1; }
    .cht-boas-vindas { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 24px; text-align: center; color: var(--tinta-2); }
    .cht-boas-icone { width: 56px; height: 56px; display: grid; place-items: center; border-radius: 16px; background: var(--ciano-fundo); color: var(--acao); font-size: 24px; }
    .cht-boas-vindas strong { color: var(--tinta); font-size: 18px; font-weight: 650; }
    .cht-atalhos { display: flex; gap: 18px; margin-top: 18px; }
    .cht-atalhos button { display: flex; flex-direction: column; align-items: center; gap: 8px; border: 0; background: transparent; color: var(--tinta); font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer; }
    .cht-atalhos span { width: 52px; height: 52px; display: grid; place-items: center; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 19px; transition: border-color var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .cht-atalhos button:hover span { border-color: var(--acao); color: var(--acao); }
    .cht-form { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 440px; margin: 0 auto; padding: 24px 18px; overflow-y: auto; }
    .cht-form h3 { margin: 0; font-size: 17px; font-weight: 650; }
    .cht-form p { margin: 0; font-size: 14px; color: var(--tinta-2); }
    .cht-form-acoes { display: flex; justify-content: flex-end; gap: 8px; }
    .cht-membros { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 4px; }
    .cht-membros li { display: flex; align-items: center; gap: 10px; padding: 4px 4px 4px 0; font-size: 14.5px; }
    .cht-membros li .cht-avatar { width: 30px; height: 30px; font-size: 12px; }
    .cht-membros li .cht-icone { margin-left: auto; width: 28px; height: 28px; }
    @keyframes cht-entrar { from { opacity: 0; transform: translateY(14px) scale(.9); } }
    @keyframes cht-sair { to { opacity: 0; transform: translateY(10px) scale(.94); } }
    @keyframes cht-conteudo { from { opacity: 0; } }
    @keyframes cht-botao-entrar { from { opacity: 0; transform: scale(.6); } }
    @keyframes cht-contador { from { transform: scale(0); } }
    @media (prefers-reduced-motion: reduce) { .cht, .cht > *, .cht-botao, .cht-contador { animation-name: cht-conteudo; } .cht { transition: none; } .cht-saindo { animation-name: cht-apagar; } .cht-botao:is(:hover, :active) { transform: none; } }
    @keyframes cht-apagar { to { opacity: 0; } }
    :host-context(.sem-animacao) :is(.cht, .cht > *, .cht-botao, .cht-contador) { animation: none; transition: none; }
  `,
})
export class Chat {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly avisos = inject(AvisosService);
  private readonly pessoas = inject(PessoasService);
  private readonly preferencias = inject(PreferenciasService);
  private readonly aparencia = inject(AparenciaService);
  private readonly router = inject(Router);

  protected readonly iniciais = iniciais;
  protected readonly filtros = FILTROS;
  protected readonly aberto = signal(false);
  protected readonly saindo = signal(false);
  protected readonly movendo = signal(false);
  private esperaSaida?: ReturnType<typeof setTimeout>;
  protected readonly tamanho = signal<Tamanho>('pequeno');
  private readonly posicao = signal<{ x: number | null; y: number | null }>({ x: null, y: null });
  private readonly tela = signal(telaSemZoom());
  protected readonly lista = signal<ChatResumo[]>([]);
  protected readonly carregado = signal(false);
  protected readonly busca = signal('');
  protected readonly filtro = signal<Filtro>('tudo');
  protected readonly ativa = signal<ChatResumo | null>(null);
  protected readonly modo = signal<Modo>('lista');
  protected readonly menuNovo = signal(false);
  protected readonly todasPessoas = signal<Pessoa[]>([]);
  protected readonly membros = signal<Pessoa[]>([]);
  protected readonly nomeGrupo = signal('');
  protected readonly criando = signal(false);

  protected readonly telaCheiaAuto = computed(() => this.tela().largura < 640);
  protected readonly cheio = computed(() => this.tamanho() === 'cheio' || this.telaCheiaAuto());
  protected readonly umaColuna = computed(() => this.tamanho() === 'pequeno' || this.tela().largura < 760);
  readonly totalNaoLidas = computed(() => this.lista().reduce((soma, c) => soma + c.naoLidas, 0));
  protected readonly visiveis = computed(() => {
    const f = this.filtro();
    const busca = this.busca().trim();
    return this.lista().filter(c =>
      (f === 'tudo' || (f === 'naoLidas' && c.naoLidas > 0) || (f === 'grupos' && c.tipo === 'G') || (f === 'diretas' && c.tipo === 'D') || (f === 'solicitacoes' && c.tipo === 'S'))
      && (!busca || contem(`${c.titulo} ${c.ultimaMensagem ?? ''}`, busca)));
  });
  protected readonly pessoasOutras = computed(() => this.todasPessoas().filter(p => p.id !== this.auth.usuario()?.id));
  protected readonly pessoasLivres = computed(() => {
    const ja = new Set(this.membros().map(p => p.id));
    return this.pessoasOutras().filter(p => !ja.has(p.id));
  });
  protected readonly caixa = computed(() => {
    const tela = this.tela();
    if (this.cheio()) return { x: 0, y: 0, largura: tela.largura, altura: tela.altura };
    const medida = MEDIDAS[this.tamanho() as Exclude<Tamanho, 'cheio'>];
    const largura = Math.min(medida.largura, tela.largura - 16);
    const altura = Math.min(medida.altura, tela.altura - 16);
    const { x, y } = this.posicao();
    return {
      x: Math.max(8, Math.min(x ?? tela.largura - largura - 24, tela.largura - largura - 8)),
      y: Math.max(8, Math.min(y ?? tela.altura - altura - 24, tela.altura - altura - 8)),
      largura,
      altura,
    };
  });

  constructor() {
    const relogio = setInterval(() => {
      if (!document.hidden) this.atualizarLista();
    }, INTERVALO);
    const aoRedimensionar = () => this.tela.set(telaSemZoom());
    addEventListener('resize', aoRedimensionar);
    window.visualViewport?.addEventListener('resize', aoRedimensionar);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(relogio);
      removeEventListener('resize', aoRedimensionar);
      window.visualViewport?.removeEventListener('resize', aoRedimensionar);
    });
    effect(() => {
      this.aparencia.atual().tamanho;
      this.tela.set(telaSemZoom());
    });
    effect(() => {
      if (this.auth.usuario()?.id) untracked(() => {
        this.atualizarLista();
        this.preferencias.lerJson<Preferencia>(CHAVE).then(p => {
          if (!p) return;
          this.tamanho.set(p.tamanho === 'cheio' ? 'grande' : p.tamanho ?? 'pequeno');
          this.posicao.set({ x: p.x ?? null, y: p.y ?? null });
        });
      });
    });
  }

  atualizarLista(): void {
    if (!this.auth.logado()) return;
    firstValueFrom(this.http.get<ChatResumo[]>(`${API}/chat`))
      .then(lista => {
        this.lista.set(lista);
        this.carregado.set(true);
        const a = this.ativa();
        if (a) this.ativa.set(lista.find(c => c.tipo === a.tipo && c.id === a.id) ?? a);
      })
      .catch(() => {});
  }

  abrir(): void {
    clearTimeout(this.esperaSaida);
    this.saindo.set(false);
    this.aberto.set(true);
    this.tela.set(telaSemZoom());
    this.atualizarLista();
  }

  protected fechar(): void {
    this.menuNovo.set(false);
    this.saindo.set(true);
    this.esperaSaida = setTimeout(() => {
      this.aberto.set(false);
      this.saindo.set(false);
    }, 180);
  }

  protected teclaEsc(evento: Event): void {
    if (evento.defaultPrevented) return;
    evento.preventDefault();
    if (this.menuNovo()) this.menuNovo.set(false);
    else if (this.modo() !== 'lista' || (this.umaColuna() && this.ativa())) this.voltar();
    else this.fechar();
  }

  protected voltar(): void {
    if (this.modo() !== 'lista') this.modo.set('lista');
    else this.ativa.set(null);
  }

  protected trocarTamanho(tamanho: Tamanho): void {
    this.tamanho.set(tamanho);
    this.salvar();
  }

  protected pegar(evento: PointerEvent): void {
    if (this.cheio() || (evento.target as HTMLElement).closest('button')) return;
    const z = zoomTela();
    const inicio = this.caixa();
    const ox = evento.clientX / z - inicio.x;
    const oy = evento.clientY / z - inicio.y;
    const alvo = evento.currentTarget as HTMLElement;
    alvo.setPointerCapture(evento.pointerId);
    this.movendo.set(true);
    const mover = (e: PointerEvent) => this.posicao.set({ x: e.clientX / z - ox, y: e.clientY / z - oy });
    const soltar = () => {
      alvo.removeEventListener('pointermove', mover);
      alvo.removeEventListener('pointerup', soltar);
      alvo.removeEventListener('pointercancel', soltar);
      this.movendo.set(false);
      const c = this.caixa();
      this.posicao.set({ x: c.x, y: c.y });
      this.salvar();
    };
    alvo.addEventListener('pointermove', mover);
    alvo.addEventListener('pointerup', soltar);
    alvo.addEventListener('pointercancel', soltar);
  }

  private salvar(): void {
    this.preferencias.gravar(CHAVE, { tamanho: this.tamanho(), ...this.posicao() } satisfies Preferencia);
  }

  protected abrirConversa(c: ChatResumo): void {
    this.modo.set('lista');
    this.ativa.set(c);
  }

  protected async iniciar(modo: Modo): Promise<void> {
    this.menuNovo.set(false);
    this.membros.set([]);
    this.nomeGrupo.set('');
    this.modo.set(modo);
    if (!this.todasPessoas().length) {
      try {
        this.todasPessoas.set((await this.pessoas.listar()).map(comoPessoa));
      } catch (erro) {
        this.avisos.erro(erro);
      }
    }
  }

  protected async conversarCom(id: number | null): Promise<void> {
    if (id) await this.criar({ participantes: [id] });
  }

  protected adicionarAoGrupo(id: number | null): void {
    const p = this.todasPessoas().find(x => x.id === id);
    if (p) this.membros.update(lista => [...lista, p]);
  }

  protected tirarDoGrupo(id: number): void {
    this.membros.update(lista => lista.filter(p => p.id !== id));
  }

  protected async criarGrupo(): Promise<void> {
    await this.criar({ participantes: this.membros().map(p => p.id), nome: this.nomeGrupo().trim() });
  }

  private async criar(corpo: { participantes: number[]; nome?: string }): Promise<void> {
    if (this.criando()) return;
    this.criando.set(true);
    try {
      const { id } = await firstValueFrom(this.http.post<{ id: number }>(`${API}/chat`, corpo));
      const lista = await firstValueFrom(this.http.get<ChatResumo[]>(`${API}/chat`));
      this.lista.set(lista);
      const tipo: Tipo = corpo.nome ? 'G' : 'D';
      const nome = corpo.nome ?? this.todasPessoas().find(p => p.id === corpo.participantes[0])?.nome ?? 'Conversa';
      this.ativa.set(lista.find(c => c.tipo === tipo && c.id === id) ?? { tipo, id, titulo: nome, idAutorUltima: null, autorUltima: null, ultimaMensagem: null, data: new Date().toISOString(), naoLidas: 0 });
      this.modo.set('lista');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.criando.set(false);
    }
  }

  protected abrirSolicitacao(id: number): void {
    if (this.telaCheiaAuto()) this.fechar();
    else if (this.tamanho() === 'cheio') this.trocarTamanho('grande');
    this.router.navigate(['/solicitacoes'], { queryParams: { sc: id } });
  }

  protected aviso(tipo: Tipo): string {
    return tipo === 'S' ? 'Combine detalhes aqui. Solicitante, comprador e aprovadores veem tudo o que for escrito nesta conversa.'
      : tipo === 'G' ? 'Só quem está no grupo vê estas mensagens.'
      : 'Só vocês dois veem estas mensagens.';
  }

  protected previa(c: ChatResumo): string {
    if (!c.ultimaMensagem) return c.tipo === 'G' ? 'Grupo criado' : 'Nenhuma mensagem ainda';
    const autor = c.idAutorUltima === this.auth.usuario()?.id ? 'Você' : c.tipo === 'D' ? null : c.autorUltima?.split(' ')[0];
    return autor ? `${autor}: ${c.ultimaMensagem}` : c.ultimaMensagem;
  }

  protected quando(data: string): string {
    const d = new Date(data);
    const hoje = new Date();
    return d.toDateString() === hoje.toDateString()
      ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  }
}
