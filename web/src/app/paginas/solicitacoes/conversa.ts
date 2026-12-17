import { DatePipe } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, OnInit, output, signal, untracked, viewChild } from '@angular/core';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { Mensagem, Participante, Reacao } from '../../core/modelos';
import { Dialogo } from '../../shared/dialogo';
import { iniciais } from '../../shared/formatos';
import { Icone, NomeIcone } from '../../shared/icone';
import { reduzirImagem } from '../../shared/imagem';
import { SolicitacoesService } from './solicitacoes.service';

interface Pendente {
  arquivo: Blob;
  nome: string;
  url: string | null;
  video: boolean;
}

interface OpcaoAnexo {
  rotulo: string;
  icone: NomeIcone;
  aceita: string;
  varios: boolean;
}

type Item = { tipo: 'dia'; rotulo: string } | { tipo: 'msg'; m: Mensagem; novoAutor: boolean };

const INTERVALO = 8000;
const LIMITE_ANEXO = 20 * 1024 * 1024;
const LADO_FOTO = 1600;
const OPCOES: OpcaoAnexo[] = [
  { rotulo: 'Documento', icone: 'arquivo', aceita: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.xml,.zip', varios: true },
  { rotulo: 'Fotos', icone: 'imagem', aceita: 'image/jpeg,image/png,image/webp,image/gif', varios: true },
  { rotulo: 'Vídeo', icone: 'video', aceita: 'video/mp4,video/webm,video/quicktime', varios: false },
  { rotulo: 'Câmera', icone: 'camera', aceita: '', varios: false },
];
const RAPIDAS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const EMOJIS = [
  { nome: 'Rostos', lista: '😀 😃 😄 😁 😅 😂 🙂 😉 😊 😍 😘 😎 🤔 😐 😴 😮 😢 😭 😡 🤯 🥳 😬 🙄 😇'.split(' ') },
  { nome: 'Gestos', lista: '👍 👎 👏 🙏 🤝 💪 👌 ✌️ 👋 🙌 👀 🫡'.split(' ') },
  { nome: 'Trabalho', lista: '✅ ❌ ⚠️ 📌 📎 📦 🚚 🛒 💰 💳 🧾 📄 📊 📅 ⏰ 📞 ✉️ 🔧 💡 🔒'.split(' ') },
  { nome: 'Símbolos', lista: '❤️ 🔥 ⭐ 🎉 💯 ❗ ❓ ➡️ ⬆️ ⬇️'.split(' ') },
];

interface ReacaoResumo {
  emoji: string;
  n: number;
  minha: boolean;
  nomes: string;
}

function diaDe(data: string): string {
  return new Date(data).toLocaleDateString('sv-SE');
}

@Component({
  selector: 'of-conversa',
  imports: [DatePipe, Dialogo, Icone],
  template: `
    <div class="cnv">
      <div class="cnv-pessoas" aria-label="Na conversa">
        <span class="cnv-pessoas-rotulo">Na conversa</span>
        @for (p of participantes(); track p.id) {
          <span class="cnv-pessoa" [class.cnv-dono]="p.papel === 'Solicitante'" [attr.data-dica]="p.nome + '\n' + p.papel + (rota() === 'solicitacoes' ? ' nesta solicitação' : '')">
            <span class="cnv-avatar" aria-hidden="true">{{ iniciais(p.nome) }}</span>
            <span class="cnv-pessoa-nome">{{ primeiroNome(p.nome) }}</span>
            <span class="cnv-papel">{{ p.papel }}</span>
          </span>
        }
      </div>

      <div #lista class="cnv-lista" aria-live="polite">
        @if (!carregado()) {
          <p class="cnv-carregando">Carregando a conversa…</p>
        } @else if (itens().length === 0) {
          <div class="cnv-ola">
            <span class="cnv-ola-icone"><of-icone nome="conversa" /></span>
            <strong>Nenhuma mensagem ainda</strong>
            <span>{{ aviso() }}</span>
          </div>
        } @else {
          @for (item of itens(); track item.tipo === 'dia' ? 'd' + item.rotulo : item.m.id) {
            @if (item.tipo === 'dia') {
              <div class="cnv-dia" role="separator"><span>{{ item.rotulo }}</span></div>
            } @else {
              <div class="cnv-msg" [class.cnv-minha]="item.m.minha" [class.cnv-novo]="item.novoAutor">
                @if (!item.m.minha) {
                  @if (item.novoAutor) { <span class="cnv-avatar cnv-avatar-msg" aria-hidden="true">{{ iniciais(item.m.autor) }}</span> }
                  @else { <span class="cnv-avatar-espaco" aria-hidden="true"></span> }
                }
                <div class="cnv-coluna">
                <div class="cnv-balao" [class.cnv-primeira]="item.novoAutor" [class.cnv-citou]="item.m.mencionados.includes(eu())">
                  @if (item.novoAutor && !item.m.minha) { <span class="cnv-autor">{{ item.m.autor }}</span> }
                  @if (item.m.anexoNome; as nome) {
                    @let url = midias().get(item.m.id);
                    @if (tipoAnexo(item.m) === 'imagem') {
                      <button type="button" class="cnv-foto" [attr.aria-label]="'Ampliar ' + nome" (click)="fotoAberta.set(item.m)">
                        @if (url) { <img [src]="url" alt="" /> } @else { <of-icone nome="imagem" /> }
                      </button>
                    } @else if (url) {
                      <video class="cnv-video" [src]="url" controls autoplay></video>
                    } @else {
                      <button type="button" class="cnv-arquivo" [class.cnv-ocupado]="abrindo() === item.m.id" [attr.aria-label]="(tipoAnexo(item.m) === 'video' ? 'Reproduzir ' : 'Baixar ') + nome" (click)="abrirAnexo(item.m)">
                        <span class="cnv-arquivo-icone"><of-icone [nome]="tipoAnexo(item.m) === 'video' ? 'video' : 'arquivo'" /></span>
                        <span class="cnv-arquivo-dados"><b>{{ nome }}</b><small class="num">{{ abrindo() === item.m.id ? 'Carregando…' : extensao(nome) + ' · ' + tamanho(item.m.anexoTamanho) }}</small></span>
                        @if (tipoAnexo(item.m) === 'arquivo') { <of-icone nome="baixar" /> }
                      </button>
                    }
                  }
                  <p class="cnv-texto">@for (p of partes(item.m.texto); track $index) {@if (p.m) {<span class="cnv-mencao">{{ p.t }}</span>} @else {<span>{{ p.t }}</span>}}<time class="cnv-hora num" [attr.data-dica]="(item.m.dataCriacao | date: 'EEEE, dd/MM/yyyy') + '\nàs ' + (item.m.dataCriacao | date: 'HH:mm')">{{ item.m.dataCriacao | date: 'HH:mm' }}@if (item.m.minha) { <of-icone class="cnv-check" nome="check" /> }</time></p>
                </div>
                @if (reacoesDe().get(item.m.id); as rs) {
                  <div class="cnv-reacoes">
                    @for (r of rs; track r.emoji) {
                      <button type="button" class="cnv-reacao" [class.cnv-reacao-minha]="r.minha" [attr.data-dica]="r.nomes" [attr.aria-label]="r.emoji + ' de ' + r.nomes" (click)="reagir(item.m.id, r.emoji)">{{ r.emoji }} <b class="num">{{ r.n }}</b></button>
                    }
                  </div>
                }
                </div>
                <span class="cnv-reagir-ancora">
                  <button type="button" class="cnv-reagir" aria-label="Reagir à mensagem" [attr.aria-expanded]="reagindo() === item.m.id" (click)="reagindo.set(reagindo() === item.m.id ? null : item.m.id)">🙂</button>
                  @if (reagindo() === item.m.id) {
                    <span class="cnv-fora" (click)="reagindo.set(null)" aria-hidden="true"></span>
                    <span class="cnv-rapidas pop-entrar" role="menu">
                      @for (e of rapidas; track e) { <button type="button" role="menuitem" (click)="reagir(item.m.id, e)">{{ e }}</button> }
                    </span>
                  }
                </span>
              </div>
            }
          }
        }
      </div>

      <form class="cnv-escrever" (submit)="$event.preventDefault(); enviar()">
        @if (mencao() && sugestoes().length) {
          <ul class="cnv-sugestoes pop-entrar" role="listbox" aria-label="Mencionar alguém da conversa">
            @for (p of sugestoes(); track p.id; let i = $index) {
              <li role="option" [class.cnv-sugestao-ativa]="i === ativa()" [attr.aria-selected]="i === ativa()" (pointerdown)="$event.preventDefault()" (click)="mencionar(p)" (mouseenter)="ativa.set(i)">
                <span class="cnv-avatar" aria-hidden="true">{{ iniciais(p.nome) }}</span>
                <span class="cnv-sugestao-nome">{{ p.nome }}</span>
                <span class="cnv-papel">{{ p.papel }}</span>
              </li>
            }
          </ul>
        }
        @if (emojisAberto()) {
          <span class="cnv-fora" (click)="emojisAberto.set(false)" aria-hidden="true"></span>
          <div class="cnv-emojis pop-entrar" role="dialog" aria-label="Emojis">
            @for (g of grupos; track g.nome) {
              <span class="cnv-emojis-grupo">{{ g.nome }}</span>
              <div>
                @for (e of g.lista; track e) { <button type="button" (click)="inserir(e)">{{ e }}</button> }
              </div>
            }
          </div>
        }
        @if (pendentes().length) {
          <ul class="cnv-pendentes" aria-label="Anexos para enviar">
            @for (p of pendentes(); track p) {
              <li>
                @if (p.url) { <img [src]="p.url" alt="" /> } @else { <span class="cnv-arquivo-icone"><of-icone [nome]="p.video ? 'video' : 'arquivo'" /></span> }
                <span class="cnv-arquivo-dados"><b>{{ p.nome }}</b><small class="num">{{ tamanho(p.arquivo.size) }}</small></span>
                <button type="button" [attr.aria-label]="'Remover ' + p.nome" (click)="remover(p)"><of-icone nome="x" /></button>
              </li>
            }
          </ul>
        }
        @if (anexarAberto()) {
          <span class="cnv-fora" (click)="anexarAberto.set(false)" aria-hidden="true"></span>
          <div class="cnv-anexar pop-entrar" role="menu" aria-label="Anexar">
            @for (o of opcoes; track o.rotulo) {
              <button type="button" role="menuitem" (click)="anexar(o)"><span class="cnv-arquivo-icone"><of-icone [nome]="o.icone" /></span>{{ o.rotulo }}</button>
            }
          </div>
        }
        <input #arquivo type="file" hidden tabindex="-1" aria-hidden="true" (change)="escolher($event)" />
        <button type="button" class="cnv-ferramenta" aria-label="Anexar" data-dica="Anexar" [attr.aria-expanded]="anexarAberto()" (click)="anexarAberto.set(!anexarAberto())"><of-icone nome="clipe" /></button>
        <button type="button" class="cnv-ferramenta" aria-label="Inserir emoji" data-dica="Emojis" [attr.aria-expanded]="emojisAberto()" (click)="emojisAberto.set(!emojisAberto())">🙂</button>
        <button type="button" class="cnv-ferramenta cnv-arroba" aria-label="Mencionar alguém" data-dica="Mencionar" (click)="inserir('@')">&#64;</button>
        <textarea #campo rows="1" maxlength="2000" placeholder="Escreva uma mensagem… use @ para mencionar" aria-label="Mensagem"
          [value]="texto()" (input)="digitar($event)" (keydown)="tecla($event)" (keydown.enter)="enter($any($event))"></textarea>
        <button type="submit" class="cnv-enviar" [class.cnv-pronto]="pronto()" aria-label="Enviar mensagem" [disabled]="!pronto() || enviando()">
          <of-icone nome="enviar" />
        </button>
      </form>
      <small class="cnv-dica">Enter envia · Shift + Enter quebra a linha</small>
      <of-dialogo titulo="Câmera" [aberto]="camera()" (fechado)="fecharCamera()">
        @if (camera()) { <video #visor class="cnv-camera" autoplay playsinline muted></video> }
        <button rodape type="button" class="btn btn-primario" (click)="fotografar()"><of-icone nome="camera" /> Tirar foto</button>
      </of-dialogo>
      <of-dialogo [titulo]="fotoAberta()?.anexoNome ?? 'Foto'" [largo]="true" [aberto]="!!fotoAberta()" (fechado)="fotoAberta.set(null)">
        <button acoes type="button" class="btn" (click)="baixar(fotoAberta()!)"><of-icone nome="baixar" /> Baixar</button>
        @if (fotoAberta(); as f) { <img class="cnv-foto-grande" [src]="midias().get(f.id)" [alt]="f.anexoNome" /> }
      </of-dialogo>
    </div>
  `,
  styles: `
    :host { display: flex; flex: 1; min-height: 0; min-width: 0; }
    .cnv { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; }
    .cnv-pessoas { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 0 0 12px; }
    .cnv-pessoas-rotulo { margin-right: 4px; font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-pessoa { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 3px; border: 1px solid var(--borda); border-radius: 999px; background: var(--superficie-solida); font-size: 14px; }
    .cnv-dono { border-color: color-mix(in srgb, var(--acao) 40%, var(--borda)); }
    .cnv-dono .cnv-papel { color: var(--acao); }
    .cnv-pessoa-nome { font-weight: 500; }
    .cnv-papel { font-size: 12px; font-weight: 700; color: var(--tinta-2); }
    .cnv-avatar { width: 22px; height: 22px; flex: none; display: grid; place-items: center; border-radius: 30%; background: var(--ciano-fundo); color: var(--acao); font-size: 10.5px; font-weight: 700; }
    .cnv-avatar-msg { width: 24px; height: 24px; align-self: flex-start; }
    .cnv-avatar-espaco { width: 24px; flex: none; }
    .cnv-lista { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 3px; margin: 0 -16px; padding: 12px 20px; border-top: 1px solid var(--borda); border-bottom: 1px solid var(--borda); background: url('/papel-conversa-claro.svg') 0 0 / 600px, #F4F9FD; scrollbar-width: thin; }
    :host-context(.dark) .cnv-lista { background: url('/fundo-conversa-escuro.webp') 0 0 / 760px auto repeat, #0B1820; }
    .cnv-dia { align-self: center; margin: 12px 0 8px; padding: 3px 12px; border: 1px solid var(--borda); border-radius: 999px; background: var(--superficie-elevada); font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-msg { display: flex; align-items: flex-start; gap: 7px; max-width: min(72%, 540px); margin-top: 2px; animation: cnv-chegar var(--dur-pop) var(--curva) var(--atraso) backwards; }
    .cnv-novo { margin-top: 8px; }
    .cnv-minha { align-self: flex-end; flex-direction: row-reverse; }
    .cnv-balao { min-width: 0; padding: 6px 11px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-elevada); box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
    .cnv-balao.cnv-primeira { border-top-left-radius: 3px; }
    .cnv-minha .cnv-balao { border-color: color-mix(in srgb, var(--acao) 30%, transparent); background: color-mix(in srgb, var(--acao) 18%, var(--superficie-elevada)); }
    .cnv-minha .cnv-balao.cnv-primeira { border-top-left-radius: 10px; border-top-right-radius: 3px; }
    .cnv-autor { display: block; font-size: 13px; font-weight: 650; color: var(--tinta-2); }
    .cnv-texto { margin: 0; font-size: 14.5px; line-height: 1.42; white-space: pre-wrap; overflow-wrap: anywhere; }
    .cnv-hora { float: right; display: inline-flex; align-items: center; gap: 3px; margin: 5px 0 0 12px; font-variant-numeric: tabular-nums; font-size: 11.5px; line-height: 1; color: var(--tinta-2); }
    .cnv-check { font-size: 13.5px; color: var(--acao); }
    .cnv-coluna { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
    .cnv-minha .cnv-coluna { align-items: flex-end; }
    .cnv-citou { border-color: var(--acao); box-shadow: 0 0 0 2px var(--ciano-fundo); }
    .cnv-mencao { padding: 0 3px; border-radius: 4px; background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .cnv-reacoes { display: flex; flex-wrap: wrap; gap: 4px; }
    .cnv-reacao { display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 8px; border: 1px solid var(--borda); border-radius: 999px; background: var(--superficie-elevada); color: var(--tinta); font: inherit; font-size: 13.5px; cursor: pointer; animation: cnv-reagiu var(--dur-pop) var(--curva) var(--atraso) backwards; transition: border-color var(--dur-micro) var(--curva), background var(--dur-micro) var(--curva); }
    .cnv-reacao b { font-size: 12.5px; font-weight: 600; color: var(--tinta-2); }
    .cnv-reacao:hover { border-color: var(--acao); }
    .cnv-reacao-minha { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda)); background: var(--ciano-fundo); }
    .cnv-reacao-minha b { color: var(--acao); }
    .cnv-fora { position: fixed; inset: 0; z-index: 67; }
    .cnv-reagir-ancora { position: relative; flex: none; align-self: center; }
    .cnv-reagir { width: 28px; height: 28px; display: grid; place-items: center; border: 1px solid var(--borda); border-radius: 50%; background: var(--superficie-elevada); font-size: 14px; line-height: 1; cursor: pointer; opacity: 0; filter: grayscale(1); transition: opacity var(--dur-micro) var(--curva), filter var(--dur-micro) var(--curva), border-color var(--dur-micro) var(--curva); }
    .cnv-msg:hover .cnv-reagir, .cnv-reagir:focus-visible, .cnv-reagir[aria-expanded="true"] { opacity: 1; }
    .cnv-reagir:hover, .cnv-reagir[aria-expanded="true"] { filter: none; border-color: var(--acao); }
    .cnv-rapidas { position: absolute; z-index: 68; bottom: calc(100% + 6px); left: 50%; translate: -50% 0; display: flex; gap: 2px; padding: 4px 6px; border: 1px solid var(--borda-forte); border-radius: 999px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); transform-origin: bottom center; }
    .cnv-minha .cnv-rapidas { left: auto; right: -6px; translate: none; transform-origin: bottom right; }
    .cnv-rapidas button, .cnv-emojis button { width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; font-size: 19px; line-height: 1; cursor: pointer; transition: background var(--t-1) var(--curva), scale var(--t-1) var(--curva); }
    .cnv-rapidas button:hover, .cnv-emojis button:hover { background: var(--hover); scale: 1.18; }
    .cnv-carregando { margin: auto; padding: 4px 14px; border-radius: 999px; background: var(--superficie-elevada); color: var(--tinta-2); }
    .cnv-ola { margin: auto; max-width: 320px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 22px 26px; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); text-align: center; color: var(--tinta-2); font-size: 14.5px; animation: cnv-chegar var(--dur-transicao) var(--curva) var(--atraso) backwards; }
    .cnv-ola strong { color: var(--tinta); font-weight: 600; }
    .cnv-ola-icone { width: 46px; height: 46px; display: grid; place-items: center; margin-bottom: 4px; border-radius: 13px; background: var(--ciano-fundo); color: var(--acao); font-size: 21px; }
    .cnv-escrever { position: relative; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 2px; margin-top: 12px; padding: 4px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-solida); transition: border-color var(--t-3) var(--curva), box-shadow var(--t-3) var(--curva); }
    .cnv-escrever:focus-within { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda-forte)); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .cnv-escrever textarea { flex: 1; min-width: 120px; min-height: 40px; max-height: 140px; padding: 10px 10px; border: 0; background: transparent; color: var(--tinta); font: inherit; font-size: 15px; line-height: 1.35; resize: none; outline: none; field-sizing: content; }
    .cnv-ferramenta { width: 36px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: 10px; background: transparent; color: var(--tinta-2); font-size: 17px; line-height: 1; cursor: pointer; filter: grayscale(1); transition: background var(--t-2) var(--curva), filter var(--t-2) var(--curva), color var(--t-2) var(--curva); }
    .cnv-ferramenta:hover, .cnv-ferramenta[aria-expanded="true"] { background: var(--hover); color: var(--acao); filter: none; }
    .cnv-arroba { font-size: 18px; font-weight: 600; filter: none; }
    .cnv-emojis { position: absolute; z-index: 68; left: 0; bottom: calc(100% + 8px); width: min(340px, 100%); max-height: min(300px, calc(var(--vvh, 100dvh) - 160px)); overflow-y: auto; display: flex; flex-direction: column; gap: 2px; padding: 10px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); scrollbar-width: thin; transform-origin: bottom left; }
    .cnv-emojis div { display: grid; grid-template-columns: repeat(auto-fill, 34px); gap: 2px; }
    .cnv-emojis-grupo { margin: 6px 2px 2px; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-emojis-grupo:first-child { margin-top: 0; }
    .cnv-sugestoes { position: absolute; z-index: 68; left: 0; bottom: calc(100% + 8px); width: min(340px, 100%); margin: 0; padding: 4px; list-style: none; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); transform-origin: bottom left; }
    .cnv-sugestoes li { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 8px; cursor: pointer; }
    .cnv-sugestao-ativa { background: var(--hover); }
    .cnv-sugestao-nome { flex: 1; min-width: 0; font-size: 14.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cnv-enviar { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: 12px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background var(--t-2) ease, color var(--t-2) ease, opacity var(--t-2) ease; }
    .cnv-enviar.cnv-pronto { background: var(--primario); color: var(--primario-texto); }
    .cnv-enviar.cnv-pronto:hover:not(:disabled) { background: var(--primario-hover); }
    .cnv-enviar:disabled:not(.cnv-pronto) { cursor: default; }
    .cnv-dica { padding-top: 6px; font-size: 12.5px; color: var(--tinta-2); }
    .cnv-foto { display: grid; place-items: center; min-width: 120px; min-height: 90px; margin: -2px -7px 4px; padding: 0; border: 0; border-radius: 9px; overflow: hidden; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 22px; cursor: zoom-in; }
    .cnv-foto img { display: block; width: 300px; max-width: 100%; max-height: 320px; object-fit: cover; }
    .cnv-video { display: block; max-width: min(100%, 320px); max-height: 320px; margin: -2px -7px 4px; border-radius: 9px; background: #000; }
    .cnv-arquivo { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; margin: 0 0 4px; padding: 7px 9px; border: 1px solid var(--borda); border-radius: 9px; background: var(--hover); color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: border-color var(--t-2) var(--curva); }
    .cnv-arquivo:hover { border-color: var(--acao); }
    .cnv-arquivo > of-icone { color: var(--tinta-2); font-size: 16px; }
    .cnv-ocupado { opacity: .6; pointer-events: none; }
    .cnv-arquivo-icone { width: 34px; height: 34px; flex: none; display: grid; place-items: center; border-radius: 9px; background: var(--ciano-fundo); color: var(--acao); font-size: 17px; }
    .cnv-arquivo-dados { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .cnv-arquivo-dados b { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cnv-arquivo-dados small { font-size: 12px; color: var(--tinta-2); }
    .cnv-pendentes { flex: 0 0 100%; min-width: 0; display: flex; gap: 6px; margin: 0; padding: 4px 4px 6px; list-style: none; overflow-x: auto; scrollbar-width: thin; }
    .cnv-pendentes li { flex: none; display: flex; align-items: center; gap: 8px; max-width: 230px; padding: 5px 6px; border: 1px solid var(--borda); border-radius: 10px; background: var(--campo-fundo); }
    .cnv-pendentes img { width: 34px; height: 34px; flex: none; border-radius: 7px; object-fit: cover; }
    .cnv-pendentes button { width: 24px; height: 24px; flex: none; display: grid; place-items: center; border: 0; border-radius: 50%; background: transparent; color: var(--tinta-2); font-size: 13px; cursor: pointer; transition: background var(--t-1) var(--curva), color var(--t-1) var(--curva); }
    .cnv-pendentes button:hover { background: var(--hover); color: var(--erro); }
    .cnv-anexar { position: absolute; z-index: 68; left: 0; bottom: calc(100% + 8px); min-width: 200px; display: flex; flex-direction: column; gap: 2px; padding: 6px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); transform-origin: bottom left; }
    .cnv-anexar button { display: flex; align-items: center; gap: 10px; padding: 6px 12px 6px 6px; border: 0; border-radius: 9px; background: transparent; color: var(--tinta); font: inherit; font-size: 14.5px; font-weight: 500; text-align: left; cursor: pointer; transition: background var(--t-1) var(--curva); }
    .cnv-anexar button:hover { background: var(--hover); }
    .cnv-camera { display: block; width: 100%; max-height: 60dvh; border-radius: 10px; background: #000; }
    .cnv-foto-grande { display: block; max-width: 100%; max-height: 70dvh; margin: 0 auto; border-radius: 8px; object-fit: contain; }
    @keyframes cnv-reagiu { from { opacity: 0; scale: .6; } }
    @keyframes cnv-chegar { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
    @media (hover: none), (pointer: coarse) {
      .cnv-reagir { opacity: .75; filter: none; }
      .cnv-dica { display: none; }
    }
    @media (max-width: 600px) {
      .cnv-pessoas { flex-wrap: wrap; gap: 4px; padding: 0 0 8px; }
      .cnv-pessoa { height: auto; min-height: 24px; padding: 2px 8px 2px 3px; font-size: 12.5px; max-width: 100%; }
      .cnv-lista { margin: 0 -10px; padding: 10px; }
      .cnv-msg { max-width: 88%; }
      .cnv-rapidas { position: fixed; left: 50% !important; right: auto !important; bottom: max(74px, env(safe-area-inset-bottom)); translate: -50% 0 !important; }
      .cnv-escrever { flex-wrap: nowrap; width: 100%; max-width: 100%; box-sizing: border-box; gap: 2px; margin-top: 8px; padding: 3px; }
      .cnv-escrever textarea { flex: 1 1 0; width: 0; min-width: 0; field-sizing: fixed; font-size: 16px; padding: 8px 6px; }
      .cnv-ferramenta { width: 32px; height: 36px; font-size: 16px; }
      .cnv-arroba { display: none; }
      .cnv-enviar { width: 38px; height: 38px; }
    }
    @media (prefers-reduced-motion: reduce) { .cnv-msg, .cnv-ola, .cnv-reacao { animation: none; } }
  `,
})
export class ConversaSolicitacao implements OnInit {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  readonly idSolicitacao = input.required<number>();
  readonly visivel = input(false);
  readonly rota = input('solicitacoes');
  readonly aviso = input('Combine detalhes aqui. Solicitante, comprador e aprovadores veem tudo o que for escrito nesta conversa.');
  readonly naoLidasIniciais = input(0);
  readonly naoLidas = output<number>();

  protected readonly iniciais = iniciais;
  protected readonly participantes = signal<Participante[]>([]);
  protected readonly mensagens = signal<Mensagem[]>([]);
  protected readonly carregado = signal(false);
  protected readonly texto = signal('');
  protected readonly enviando = signal(false);
  private readonly naoVistas = signal(0);
  private readonly auth = inject(AuthService);
  protected readonly eu = computed(() => this.auth.usuario()?.id ?? 0);
  protected readonly rapidas = RAPIDAS;
  protected readonly grupos = EMOJIS;
  protected readonly reagindo = signal<number | null>(null);
  protected readonly emojisAberto = signal(false);
  protected readonly mencao = signal<{ inicio: number; termo: string } | null>(null);
  protected readonly opcoes = OPCOES;
  protected readonly anexarAberto = signal(false);
  protected readonly pendentes = signal<Pendente[]>([]);
  protected readonly pronto = computed(() => !!this.texto().trim() || this.pendentes().length > 0);
  protected readonly midias = signal(new Map<number, string>());
  protected readonly abrindo = signal<number | null>(null);
  protected readonly fotoAberta = signal<Mensagem | null>(null);
  protected readonly camera = signal(false);
  private readonly pedidas = new Set<number>();
  private fluxo: MediaStream | null = null;
  protected readonly ativa = signal(0);
  private readonly reacoes = signal<Reacao[]>([]);
  protected readonly reacoesDe = computed(() => {
    const porMensagem = new Map<number, ReacaoResumo[]>();
    for (const r of this.reacoes()) {
      const lista = porMensagem.get(r.idMensagem) ?? [];
      const atual = lista.find(x => x.emoji === r.emoji);
      const nome = r.idUsuario === this.eu() ? 'Você' : r.usuario;
      if (atual) {
        atual.n++;
        atual.minha ||= r.idUsuario === this.eu();
        atual.nomes += `, ${nome}`;
      } else {
        lista.push({ emoji: r.emoji, n: 1, minha: r.idUsuario === this.eu(), nomes: nome });
      }
      porMensagem.set(r.idMensagem, lista);
    }
    return porMensagem;
  });
  protected readonly sugestoes = computed(() => {
    const termo = (this.mencao()?.termo ?? '').toLocaleLowerCase('pt-BR');
    return this.participantes().filter(p => p.id !== this.eu() && p.nome.toLocaleLowerCase('pt-BR').includes(termo)).slice(0, 6);
  });
  private readonly padraoMencao = computed(() => {
    const nomes = this.participantes().map(p => p.nome).sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return nomes.length ? new RegExp(`(@(?:${nomes.join('|')}))`) : null;
  });
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');
  private readonly campo = viewChild<ElementRef<HTMLTextAreaElement>>('campo');
  private readonly arquivo = viewChild<ElementRef<HTMLInputElement>>('arquivo');
  private readonly visor = viewChild<ElementRef<HTMLVideoElement>>('visor');
  private relogio?: ReturnType<typeof setInterval>;

  protected readonly itens = computed<Item[]>(() => {
    const hoje = new Date().toLocaleDateString('sv-SE');
    const ontem = new Date(Date.now() - 86400000).toLocaleDateString('sv-SE');
    const itens: Item[] = [];
    let anterior: Mensagem | null = null;
    for (const m of this.mensagens()) {
      const dia = diaDe(m.dataCriacao);
      if (!anterior || diaDe(anterior.dataCriacao) !== dia) {
        const data = new Date(m.dataCriacao);
        const curta = data.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '').replace(' de ', ' ');
        const semana = data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
        itens.push({ tipo: 'dia', rotulo: `${dia === hoje ? 'Hoje' : dia === ontem ? 'Ontem' : semana} · ${curta}` });
        anterior = null;
      }
      const novoAutor = !anterior || anterior.idUsuario !== m.idUsuario || new Date(m.dataCriacao).getTime() - new Date(anterior.dataCriacao).getTime() > 5 * 60000;
      itens.push({ tipo: 'msg', m, novoAutor });
      anterior = m;
    }
    return itens;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearInterval(this.relogio);
      this.fecharCamera();
      this.soltarMidias();
      this.pendentes().forEach(p => p.url && URL.revokeObjectURL(p.url));
    });
    effect(() => {
      for (const m of this.mensagens()) if (this.tipoAnexo(m) === 'imagem') untracked(() => this.carregarMidia(m));
    });
    effect(() => {
      const visor = this.visor()?.nativeElement;
      if (visor) visor.srcObject = this.fluxo;
    });
    effect(() => {
      if (this.visivel()) untracked(() => this.lendo(true));
    });
    effect(() => {
      this.idSolicitacao();
      this.rota();
      untracked(() => this.reiniciar());
    });
    effect(aoLimpar => {
      const el = this.lista()?.nativeElement;
      if (!el) return;
      const aoRolar = () => {
        if (this.naoVistas() > 0) this.lendo();
      };
      el.addEventListener('scroll', aoRolar, { passive: true });
      aoLimpar(() => el.removeEventListener('scroll', aoRolar));
    });
    afterNextRender(() => this.rolarParaFim(false));
  }

  ngOnInit(): void {
    this.relogio = setInterval(() => this.buscar(false), INTERVALO);
  }

  private reiniciar(): void {
    this.soltarMidias();
    this.mensagens.set([]);
    this.participantes.set([]);
    this.carregado.set(false);
    this.naoVistas.set(this.naoLidasIniciais());
    this.buscar(true);
  }

  protected primeiroNome(nome: string): string {
    return nome.trim().split(/\s+/)[0];
  }

  protected partes(texto: string): { t: string; m: boolean }[] {
    const padrao = this.padraoMencao();
    if (!padrao) return [{ t: texto, m: false }];
    return texto.split(padrao).map((t, i) => ({ t, m: i % 2 === 1 })).filter(p => p.t);
  }

  protected async reagir(idMensagem: number, emoji: string): Promise<void> {
    this.reagindo.set(null);
    try {
      await this.servico.reagir(this.idSolicitacao(), idMensagem, emoji, this.rota());
      await this.buscar(false);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected inserir(trecho: string): void {
    const campo = this.campo()?.nativeElement;
    if (!campo) return;
    const inicio = campo.selectionStart ?? campo.value.length;
    const fim = campo.selectionEnd ?? inicio;
    this.escrever(campo, campo.value.slice(0, inicio) + trecho + campo.value.slice(fim), inicio + trecho.length);
  }

  protected mencionar(p: Participante): void {
    const campo = this.campo()?.nativeElement;
    const m = this.mencao();
    if (!campo || !m) return;
    const fim = campo.selectionStart ?? campo.value.length;
    const trecho = `@${p.nome} `;
    this.escrever(campo, campo.value.slice(0, m.inicio) + trecho + campo.value.slice(fim), m.inicio + trecho.length);
  }

  private escrever(campo: HTMLTextAreaElement, valor: string, cursor: number): void {
    campo.value = valor;
    campo.setSelectionRange(cursor, cursor);
    campo.focus();
    campo.dispatchEvent(new Event('input'));
  }

  protected tecla(evento: KeyboardEvent): void {
    const n = this.sugestoes().length;
    if (!this.mencao() || !n) return;
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault();
      this.ativa.update(i => (i + (evento.key === 'ArrowDown' ? 1 : n - 1)) % n);
    } else if (evento.key === 'Tab') {
      evento.preventDefault();
      this.mencionar(this.sugestoes()[this.ativa()]);
    } else if (evento.key === 'Escape') {
      evento.preventDefault();
      evento.stopPropagation();
      this.mencao.set(null);
    }
  }

  protected digitar(evento: Event): void {
    const campo = evento.target as HTMLTextAreaElement;
    this.texto.set(campo.value);
    const antes = campo.value.slice(0, campo.selectionStart ?? campo.value.length);
    const achado = /(?:^|\s)@([\p{L} ]{0,30})$/u.exec(antes);
    this.mencao.set(achado ? { inicio: antes.length - achado[1].length - 1, termo: achado[1] } : null);
    this.ativa.set(0);
    campo.style.height = 'auto';
    campo.style.height = `${Math.min(campo.scrollHeight + 2, 140)}px`;
  }

  protected enter(evento: KeyboardEvent): void {
    if (evento.shiftKey || evento.isComposing) return;
    evento.preventDefault();
    if (this.mencao() && this.sugestoes().length) {
      this.mencionar(this.sugestoes()[this.ativa()]);
      return;
    }
    this.enviar();
  }

  protected async enviar(): Promise<void> {
    const texto = this.texto().trim();
    const pendentes = this.pendentes();
    if (!this.pronto() || this.enviando()) return;
    this.enviando.set(true);
    let enviou = false;
    try {
      const mencionados = this.participantes().filter(p => texto.includes(`@${p.nome}`)).map(p => p.id);
      if (!pendentes.length) {
        await this.servico.enviarMensagem(this.idSolicitacao(), texto, mencionados, this.rota());
        enviou = true;
      }
      for (const p of pendentes) {
        await this.servico.enviarAnexo(this.idSolicitacao(), p.arquivo, p.nome, enviou ? '' : texto, enviou ? [] : mencionados, this.rota());
        enviou = true;
        this.remover(p);
      }
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      if (enviou) await this.limparCampo();
      this.enviando.set(false);
    }
  }

  private async limparCampo(): Promise<void> {
    this.texto.set('');
    this.mencao.set(null);
    this.emojisAberto.set(false);
    const campo = this.campo()?.nativeElement;
    if (campo) {
      campo.value = '';
      campo.style.height = '';
      campo.focus();
    }
    await this.buscar(false);
    this.rolarParaFim(true);
  }

  protected tipoAnexo(m: Mensagem): 'imagem' | 'video' | 'arquivo' | null {
    if (!m.anexoTipo) return null;
    return m.anexoTipo.startsWith('image/') ? 'imagem' : m.anexoTipo.startsWith('video/') ? 'video' : 'arquivo';
  }

  protected extensao(nome: string): string {
    return nome.includes('.') ? nome.split('.').pop()!.toUpperCase() : 'Arquivo';
  }

  protected tamanho(bytes: number | null): string {
    const kb = (bytes ?? 0) / 1024;
    return kb < 1024 ? `${Math.max(1, Math.round(kb))} KB` : `${(kb / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
  }

  protected anexar(opcao: OpcaoAnexo): void {
    this.anexarAberto.set(false);
    const entrada = this.arquivo()?.nativeElement;
    if (!opcao.aceita) {
      this.abrirCamera();
    } else if (entrada) {
      entrada.accept = opcao.aceita;
      entrada.multiple = opcao.varios;
      entrada.click();
    }
  }

  protected async escolher(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const arquivos = [...(entrada.files ?? [])];
    entrada.value = '';
    for (const arquivo of arquivos) await this.adicionar(arquivo, arquivo.name);
    this.campo()?.nativeElement.focus();
  }

  private async adicionar(arquivo: Blob, nome: string): Promise<void> {
    if (this.pendentes().length >= 10) {
      this.avisos.info('Envie até 10 anexos por vez.');
      return;
    }
    let imagem = /^image\/(jpeg|png|webp|gif)$/.test(arquivo.type);
    if (imagem && arquivo.type !== 'image/gif') {
      try {
        const canvas = await reduzirImagem(arquivo, LADO_FOTO);
        const reduzida = await new Promise<Blob | null>(pronto => canvas.toBlob(pronto, 'image/jpeg', 0.85));
        if (reduzida) {
          arquivo = reduzida;
          nome = nome.replace(/\.[^.]+$/, '') + '.jpg';
        }
      } catch {
        imagem = false;
      }
    }
    if (arquivo.size > LIMITE_ANEXO) {
      this.avisos.info(`"${nome}" passa de 20 MB e não pode ser anexado.`);
      return;
    }
    this.pendentes.update(lista => [...lista, { arquivo, nome, url: imagem ? URL.createObjectURL(arquivo) : null, video: arquivo.type.startsWith('video/') }]);
  }

  protected remover(p: Pendente): void {
    if (p.url) URL.revokeObjectURL(p.url);
    this.pendentes.update(lista => lista.filter(x => x !== p));
  }

  protected async abrirAnexo(m: Mensagem): Promise<void> {
    this.abrindo.set(m.id);
    try {
      if (this.tipoAnexo(m) === 'video') await this.carregarMidia(m, true);
      else await this.baixar(m);
    } finally {
      this.abrindo.set(null);
    }
  }

  private async carregarMidia(m: Mensagem, avisar = false): Promise<void> {
    if (this.pedidas.has(m.id)) return;
    this.pedidas.add(m.id);
    const id = this.idSolicitacao();
    try {
      const url = URL.createObjectURL(await this.servico.anexo(id, m.id, this.rota()));
      if (id !== this.idSolicitacao()) return URL.revokeObjectURL(url);
      this.midias.update(mapa => new Map(mapa).set(m.id, url));
    } catch (erro) {
      this.pedidas.delete(m.id);
      if (avisar) this.avisos.erro(erro);
    }
  }

  protected async baixar(m: Mensagem): Promise<void> {
    try {
      const pronta = this.midias().get(m.id);
      const url = pronta ?? URL.createObjectURL(await this.servico.anexo(this.idSolicitacao(), m.id, this.rota()));
      Object.assign(document.createElement('a'), { href: url, download: m.anexoNome ?? 'anexo' }).click();
      if (!pronta) setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  private soltarMidias(): void {
    this.midias().forEach(url => URL.revokeObjectURL(url));
    this.midias.set(new Map());
    this.pedidas.clear();
  }

  private async abrirCamera(): Promise<void> {
    try {
      this.fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      this.camera.set(true);
    } catch {
      this.avisos.info('Não foi possível abrir a câmera. Confira a permissão do navegador ou use Fotos.');
    }
  }

  protected async fotografar(): Promise<void> {
    const visor = this.visor()?.nativeElement;
    if (!visor?.videoWidth) return;
    const canvas = Object.assign(document.createElement('canvas'), { width: visor.videoWidth, height: visor.videoHeight });
    canvas.getContext('2d')!.drawImage(visor, 0, 0);
    const foto = await new Promise<Blob | null>(pronto => canvas.toBlob(pronto, 'image/jpeg', 0.88));
    this.fecharCamera();
    if (foto) await this.adicionar(foto, `foto-${new Date().toLocaleString('sv-SE').replace(/\D/g, '').slice(0, 12)}.jpg`);
  }

  protected fecharCamera(): void {
    this.fluxo?.getTracks().forEach(faixa => faixa.stop());
    this.fluxo = null;
    this.camera.set(false);
  }

  protected lendo(forcar = false): void {
    if (!this.visivel() && !forcar) return;
    const ultima = this.mensagens().at(-1);
    if (this.naoVistas() > 0 && ultima) {
      this.naoVistas.set(0);
      this.naoLidas.emit(0);
      this.servico.marcarLidas(this.idSolicitacao(), ultima.id, this.rota()).catch(() => {});
    }
  }

  private async buscar(inicial: boolean): Promise<void> {
    try {
      const ultima = this.mensagens().at(-1)?.id ?? 0;
      const conversa = await this.servico.conversa(this.idSolicitacao(), inicial ? 0 : ultima, this.rota());
      this.participantes.set(conversa.participantes);
      this.reacoes.set(conversa.reacoes ?? []);
      if (inicial) {
        this.mensagens.set(conversa.mensagens);
      } else if (conversa.mensagens.length) {
        const perto = this.pertoDoFim();
        this.mensagens.update(atual => [...atual, ...conversa.mensagens.filter(m => m.id > ultima)]);
        const deOutros = conversa.mensagens.filter(m => !m.minha).length;
        if (deOutros) {
          this.naoVistas.update(n => n + deOutros);
          this.naoLidas.emit(this.naoVistas());
        }
        if (perto) this.rolarParaFim(true);
      }
      this.carregado.set(true);
      if (inicial) this.rolarParaFim(false);
      if (this.visivel()) this.lendo();
    } catch (erro) {
      if (inicial) {
        this.carregado.set(true);
        this.avisos.erro(erro);
      }
    }
  }

  private pertoDoFim(): boolean {
    const el = this.lista()?.nativeElement;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  private rolarParaFim(suave: boolean): void {
    requestAnimationFrame(() => {
      const el = this.lista()?.nativeElement;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: suave ? 'smooth' : 'auto' });
    });
  }
}
