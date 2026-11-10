import { DatePipe } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, input, OnInit, output, signal, untracked, viewChild } from '@angular/core';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { Mensagem, Participante, Reacao } from '../../core/modelos';
import { iniciais } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { SolicitacoesService } from './solicitacoes.service';

type Item = { tipo: 'dia'; rotulo: string } | { tipo: 'msg'; m: Mensagem; novoAutor: boolean };

const INTERVALO = 8000;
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
  imports: [DatePipe, Icone],
  template: `
    <div class="cnv">
      <div class="cnv-pessoas" aria-label="Na conversa">
        <span class="cnv-pessoas-rotulo">Na conversa</span>
        @for (p of participantes(); track p.id) {
          <span class="cnv-pessoa" [class.cnv-dono]="p.papel === 'Solicitante'" [attr.data-dica]="p.nome + '\n' + p.papel + ' nesta solicitação'">
            <span class="cnv-avatar" aria-hidden="true">{{ iniciais(p.nome) }}</span>
            <span class="cnv-pessoa-nome">{{ primeiroNome(p.nome) }}</span>
            <span class="cnv-papel">{{ p.papel }}</span>
          </span>
        }
      </div>

      <div #lista class="cnv-lista" aria-live="polite" (scroll)="lendo()">
        @if (!carregado()) {
          <p class="cnv-carregando">Carregando a conversa…</p>
        } @else if (itens().length === 0) {
          <div class="cnv-ola">
            <span class="cnv-ola-icone"><of-icone nome="conversa" /></span>
            <strong>Nenhuma mensagem ainda</strong>
            <span>Combine detalhes aqui. Solicitante, comprador e aprovadores veem tudo o que for escrito nesta conversa.</span>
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
              <li role="option" [class.cnv-sugestao-ativa]="i === ativa()" [attr.aria-selected]="i === ativa()" (mousedown)="$event.preventDefault(); mencionar(p)" (mouseenter)="ativa.set(i)">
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
        <button type="button" class="cnv-ferramenta" aria-label="Inserir emoji" data-dica="Emojis" [attr.aria-expanded]="emojisAberto()" (click)="emojisAberto.set(!emojisAberto())">🙂</button>
        <button type="button" class="cnv-ferramenta cnv-arroba" aria-label="Mencionar alguém" data-dica="Mencionar&#10;Ou digite @ e o nome" (click)="inserir('@')">&#64;</button>
        <textarea #campo rows="1" maxlength="2000" placeholder="Escreva uma mensagem… use @ para mencionar" aria-label="Mensagem"
          [value]="texto()" (input)="digitar($event)" (keydown)="tecla($event)" (keydown.enter)="enter($any($event))"></textarea>
        <button type="submit" class="cnv-enviar" [class.cnv-pronto]="!!texto().trim()" aria-label="Enviar mensagem" title="Enviar (Enter)" [disabled]="!texto().trim() || enviando()">
          <of-icone nome="enviar" />
        </button>
      </form>
      <small class="cnv-dica">Enter envia · Shift + Enter quebra a linha</small>
    </div>
  `,
  styles: `
    :host { display: flex; flex: 1; min-height: 0; }
    .cnv { flex: 1; min-height: 0; display: flex; flex-direction: column; }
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
    .cnv-lista { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; margin: 0 -16px; padding: 12px 20px; border-top: 1px solid var(--borda); border-bottom: 1px solid var(--borda); background: color-mix(in srgb, var(--neutro-fundo) 60%, var(--superficie-solida)) url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'480'%20height%3D'480'%20viewBox%3D'0%200%20480%20480'%20fill%3D'none'%20stroke-width%3D'1.5'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cstyle%3Epath%7Bvector-effect%3Anon-scaling-stroke%7D%3C%2Fstyle%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(40%2042)%20rotate(20)%20scale(1.98)%20translate(-12%20-12)'%20d%3D'M3%204h2l2.5%2011h10l2-8H6%20M9%2020a1%201%200%201%200%200-2%201%201%200%200%200%200%202z%20M17%2020a1%201%200%201%200%200-2%201%201%200%200%200%200%202z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(124%2036)%20rotate(-1)%20scale(1.26)%20translate(-12%20-12)'%20d%3D'M3%206h18v12H3z%20M3%2010h18%20M7%2015h4'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(207%2035)%20rotate(-13)%20scale(1.84)%20translate(-12%20-12)'%20d%3D'M3%2012V4h8l10%2010-8%208z%20M7.5%208h.01'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(278%2040)%20rotate(9)%20scale(2.21)%20translate(-12%20-12)'%20d%3D'M12%2021a9%209%200%201%200%200-18%209%209%200%200%200%200%2018z%20M8.5%2012l2.5%202.5%204.5-5'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(362%2035)%20rotate(8)%20scale(1.17)%20translate(-12%20-12)'%20d%3D'M12%2012a4%204%200%201%200%200-8%204%204%200%200%200%200%208z%20M4%2021c0-4%204-6%208-6s8%202%208%206'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(442%2044)%20rotate(-5)%20scale(2.16)%20translate(-12%20-12)'%20d%3D'M5%2021V4h9v17%20M14%209h5v12%20M8%208h3%20M8%2012h3%20M8%2016h3%20M3%2021h18'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(42%20113)%20rotate(3)%20scale(1.87)%20translate(-12%20-12)'%20d%3D'M11%2018a7%207%200%201%200%200-14%207%207%200%200%200%200%2014z%20M20%2020l-4-4'%2F%3E%3Ctext%20transform%3D'rotate(-3%20160%20126)'%20x%3D'160'%20y%3D'126'%20text-anchor%3D'middle'%20font-family%3D'Inter%2CSegoe%20UI%2CArial%2Csans-serif'%20font-size%3D'27'%20font-weight%3D'700'%20letter-spacing%3D'-.5'%20stroke%3D'none'%20fill%3D'%235B6670'%20fill-opacity%3D'0'%3EOmni%3Ctspan%20fill%3D'%231E6F80'%20fill-opacity%3D'0'%3EFlow%3C%2Ftspan%3E%3C%2Ftext%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(278%20112)%20rotate(-20)%20scale(1.98)%20translate(-12%20-12)'%20d%3D'M4%206h16v14H4z%20M4%2010h16%20M8%203v4%20M16%203v4%20M8%2014h2%20M12%2014h2%20M8%2017h2'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(364%20119)%20rotate(12)%20scale(2.31)%20translate(-12%20-12)'%20d%3D'M12%204v16%20M7%2020h10%20M5%207h14%20M5%207l-2.5%206a2.5%202.5%200%200%200%205%200z%20M19%207l-2.5%206a2.5%202.5%200%200%200%205%200z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(445%20122)%20rotate(0)%20scale(1.33)%20translate(-12%20-12)'%20d%3D'M8%204h8v3H8z%20M6%205H5v16h14V5h-1%20M9%2014l2%202%204-4'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(34%20196)%20rotate(1)%20scale(1.25)%20translate(-12%20-12)'%20d%3D'M14%203H7a2%202%200%200%200-2%202v14a2%202%200%200%200%202%202h10a2%202%200%200%200%202-2V8z%20M14%203v5h5%20M9%2013h6%20M9%2017h4'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(128%20195)%20rotate(3)%20scale(1.92)%20translate(-12%20-12)'%20d%3D'M21%208l-9-5-9%205v8l9%205%209-5V8z%20M3%208l9%205%209-5%20M12%2013v8'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(207%20201)%20rotate(-20)%20scale(2.34)%20translate(-12%20-12)'%20d%3D'M3%2013h8v8H3z%20M13%2013h8v8h-8z%20M8%204h8v8H8z%20M7%2013v3%20M17%2013v3%20M12%204v3'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(283%20199)%20rotate(5)%20scale(1.37)%20translate(-12%20-12)'%20d%3D'M19%205L5%2019%20M7.5%209a2%202%200%201%200%200-4%202%202%200%200%200%200%204z%20M16.5%2019a2%202%200%201%200%200-4%202%202%200%200%200%200%204z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(359%20203)%20rotate(-16)%20scale(1.76)%20translate(-12%20-12)'%20d%3D'M3%206h18v12H3z%20M3%207l9%206%209-6'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(445%20208)%20rotate(-19)%20scale(2.30)%20translate(-12%20-12)'%20d%3D'M21%203L3%2010l7%203%203%207z%20M10%2013l5-5'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(32%20287)%20rotate(13)%20scale(2.26)%20translate(-12%20-12)'%20d%3D'M6%203h12v18l-3-2-3%202-3-2-3%202z%20M9%208h6%20M9%2012h6'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(126%20271)%20rotate(-22)%20scale(1.27)%20translate(-12%20-12)'%20d%3D'M7%2011v9H4v-9z%20M7%2011l4-7c1.5%200%202.500%201%202%203l-.5%203h5c1.5%200%202.300%201.200%202%202.500l-1.5%206c-.3%201-1%201.500-2%201.500H7'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(193%20280)%20rotate(-9)%20scale(2.03)%20translate(-12%20-12)'%20d%3D'M12%2021a9%209%200%201%200%200-18%209%209%200%200%200%200%2018z%20M12%207v5l3%202'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(273%20278)%20rotate(-14)%20scale(1.79)%20translate(-12%20-12)'%20d%3D'M12%2021a9%209%200%201%200%200-18%209%209%200%200%200%200%2018z%20M14.5%209.5c-.5-1-1.5-1.5-2.5-1.5-1.5%200-2.5.9-2.5%202s1%201.7%202.5%202%202.5.9%202.5%202-1%202-2.5%202c-1%200-2-.5-2.5-1.5%20M12%206.5V8%20M12%2016v1.5'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(357%20271)%20rotate(-18)%20scale(1.43)%20translate(-12%20-12)'%20d%3D'M4%2020h16%20M7%2020v-6%20M12%2020V8%20M17%2020v-9'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(440%20273)%20rotate(-6)%20scale(2.29)%20translate(-12%20-12)'%20d%3D'M12%2021s7-6%207-11a7%207%200%201%200-14%200c0%205%207%2011%207%2011z%20M12%2012a2%202%200%201%200%200-4%202%202%200%200%200%200%204z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(49%20354)%20rotate(-1)%20scale(2.05)%20translate(-12%20-12)'%20d%3D'M4%206v12%20M7%206v12%20M10%206v9%20M13%206v12%20M16%206v9%20M20%206v12'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(129%20365)%20rotate(-14)%20scale(2.28)%20translate(-12%20-12)'%20d%3D'M2%206h11v10H2z%20M13%209h4l3%203v4h-7%20M6.5%2019a1.5%201.5%200%201%200%200-3%201.5%201.5%200%200%200%200%203z%20M16.5%2019a1.5%201.5%200%201%200%200-3%201.5%201.5%200%200%200%200%203z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(202%20358)%20rotate(3)%20scale(1.43)%20translate(-12%20-12)'%20d%3D'M4%205h16v11H9l-5%204z%20M8%209h8%20M8%2012h5'%2F%3E%3Ctext%20transform%3D'rotate(7%20320%20366)'%20x%3D'320'%20y%3D'366'%20text-anchor%3D'middle'%20font-family%3D'Inter%2CSegoe%20UI%2CArial%2Csans-serif'%20font-size%3D'27'%20font-weight%3D'700'%20letter-spacing%3D'-.5'%20stroke%3D'none'%20fill%3D'%235B6670'%20fill-opacity%3D'0'%3EOmni%3Ctspan%20fill%3D'%231E6F80'%20fill-opacity%3D'0'%3EFlow%3C%2Ftspan%3E%3C%2Ftext%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(437%20366)%20rotate(-19)%20scale(1.43)%20translate(-12%20-12)'%20d%3D'M12%203l8%203v6c0%205-3.5%208-8%209-4.5-1-8-4-8-9V6z%20M9%2012l2%202%204-4'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(44%20435)%20rotate(-16)%20scale(1.26)%20translate(-12%20-12)'%20d%3D'M3%204h2l2.5%2011h10l2-8H6%20M9%2020a1%201%200%201%200%200-2%201%201%200%200%200%200%202z%20M17%2020a1%201%200%201%200%200-2%201%201%200%200%200%200%202z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(125%20443)%20rotate(21)%20scale(1.81)%20translate(-12%20-12)'%20d%3D'M3%206h18v12H3z%20M3%2010h18%20M7%2015h4'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(203%20434)%20rotate(2)%20scale(2.16)%20translate(-12%20-12)'%20d%3D'M3%2012V4h8l10%2010-8%208z%20M7.5%208h.01'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(271%20438)%20rotate(-2)%20scale(1.44)%20translate(-12%20-12)'%20d%3D'M12%2021a9%209%200%201%200%200-18%209%209%200%200%200%200%2018z%20M8.5%2012l2.5%202.5%204.5-5'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(355%20431)%20rotate(20)%20scale(1.98)%20translate(-12%20-12)'%20d%3D'M12%2012a4%204%200%201%200%200-8%204%204%200%200%200%200%208z%20M4%2021c0-4%204-6%208-6s8%202%208%206'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(439%20434)%20rotate(-11)%20scale(2.32)%20translate(-12%20-12)'%20d%3D'M5%2021V4h9v17%20M14%209h5v12%20M8%208h3%20M8%2012h3%20M8%2016h3%20M3%2021h18'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(12%2012)%20rotate(43)%20scale(0.74)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(88%2012)%20rotate(70)%20scale(1.09)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(158%2012)%20rotate(81)%20scale(1.16)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(241%2012)%20rotate(125)%20scale(1.17)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(320%2012)%20rotate(298)%20scale(0.84)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(404%2012)%20rotate(270)%20scale(1.20)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(12%2077)%20rotate(7)%20scale(0.80)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(76%2084)%20rotate(357)%20scale(0.85)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(165%2081)%20rotate(259)%20scale(0.91)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(236%2078)%20rotate(247)%20scale(0.84)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(323%2084)%20rotate(44)%20scale(1.13)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(404%2078)%20rotate(194)%20scale(1.15)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(12%20159)%20rotate(332)%20scale(0.80)%20translate(-12%20-12)'%20d%3D'M12%206l2%204%204%202-4%202-2%204-2-4-4-2%204-2z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(77%20157)%20rotate(205)%20scale(1.13)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(166%20159)%20rotate(332)%20scale(0.73)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(240%20157)%20rotate(215)%20scale(0.94)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(318%20158)%20rotate(222)%20scale(0.85)%20translate(-12%20-12)'%20d%3D'M2%2012c3-4%205-4%208%200s5%204%208%200%203-3%204-3'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(400%20166)%20rotate(295)%20scale(1.00)%20translate(-12%20-12)'%20d%3D'M12%206l2%204%204%202-4%202-2%204-2-4-4-2%204-2z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(12%20247)%20rotate(65)%20scale(0.86)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(86%20245)%20rotate(6)%20scale(0.73)%20translate(-12%20-12)'%20d%3D'M2%2012h14%20M18%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(165%20243)%20rotate(200)%20scale(1.18)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(245%20237)%20rotate(0)%20scale(0.96)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(317%20246)%20rotate(197)%20scale(0.91)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(403%20239)%20rotate(208)%20scale(0.91)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(12%20316)%20rotate(254)%20scale(1.11)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(79%20317)%20rotate(211)%20scale(1.03)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(162%20320)%20rotate(321)%20scale(0.91)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(246%20328)%20rotate(66)%20scale(0.96)%20translate(-12%20-12)'%20d%3D'M12%206l2%204%204%202-4%202-2%204-2-4-4-2%204-2z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(317%20320)%20rotate(176)%20scale(0.87)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(401%20319)%20rotate(255)%20scale(0.82)%20translate(-12%20-12)'%20d%3D'M2%2012h14%20M18%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(12%20407)%20rotate(102)%20scale(1.10)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(84%20402)%20rotate(339)%20scale(0.93)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%235B6670'%20stroke-opacity%3D'.2'%20transform%3D'translate(162%20398)%20rotate(220)%20scale(1.06)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(238%20405)%20rotate(252)%20scale(0.97)%20translate(-12%20-12)'%20d%3D'M12%206l2%204%204%202-4%202-2%204-2-4-4-2%204-2z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(324%20407)%20rotate(78)%20scale(0.88)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3Cpath%20stroke%3D'%231E6F80'%20stroke-opacity%3D'.34'%20transform%3D'translate(408%20398)%20rotate(325)%20scale(1.06)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3C%2Fsvg%3E") 0 0 / 480px; scroll-behavior: smooth; scrollbar-width: thin; }
    :host-context(.dark) .cnv-lista { background-image: url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20width%3D'480'%20height%3D'480'%20viewBox%3D'0%200%20480%20480'%20fill%3D'none'%20stroke-width%3D'1.5'%20stroke-linecap%3D'round'%20stroke-linejoin%3D'round'%3E%3Cstyle%3Epath%7Bvector-effect%3Anon-scaling-stroke%7D%3C%2Fstyle%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(40%2042)%20rotate(20)%20scale(1.98)%20translate(-12%20-12)'%20d%3D'M3%204h2l2.5%2011h10l2-8H6%20M9%2020a1%201%200%201%200%200-2%201%201%200%200%200%200%202z%20M17%2020a1%201%200%201%200%200-2%201%201%200%200%200%200%202z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(124%2036)%20rotate(-1)%20scale(1.26)%20translate(-12%20-12)'%20d%3D'M3%206h18v12H3z%20M3%2010h18%20M7%2015h4'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(207%2035)%20rotate(-13)%20scale(1.84)%20translate(-12%20-12)'%20d%3D'M3%2012V4h8l10%2010-8%208z%20M7.5%208h.01'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(278%2040)%20rotate(9)%20scale(2.21)%20translate(-12%20-12)'%20d%3D'M12%2021a9%209%200%201%200%200-18%209%209%200%200%200%200%2018z%20M8.5%2012l2.5%202.5%204.5-5'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(362%2035)%20rotate(8)%20scale(1.17)%20translate(-12%20-12)'%20d%3D'M12%2012a4%204%200%201%200%200-8%204%204%200%200%200%200%208z%20M4%2021c0-4%204-6%208-6s8%202%208%206'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(442%2044)%20rotate(-5)%20scale(2.16)%20translate(-12%20-12)'%20d%3D'M5%2021V4h9v17%20M14%209h5v12%20M8%208h3%20M8%2012h3%20M8%2016h3%20M3%2021h18'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(42%20113)%20rotate(3)%20scale(1.87)%20translate(-12%20-12)'%20d%3D'M11%2018a7%207%200%201%200%200-14%207%207%200%200%200%200%2014z%20M20%2020l-4-4'%2F%3E%3Ctext%20transform%3D'rotate(-3%20160%20126)'%20x%3D'160'%20y%3D'126'%20text-anchor%3D'middle'%20font-family%3D'Inter%2CSegoe%20UI%2CArial%2Csans-serif'%20font-size%3D'27'%20font-weight%3D'700'%20letter-spacing%3D'-.5'%20stroke%3D'none'%20fill%3D'%239AA7B2'%20fill-opacity%3D'0'%3EOmni%3Ctspan%20fill%3D'%238CCBD8'%20fill-opacity%3D'0'%3EFlow%3C%2Ftspan%3E%3C%2Ftext%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(278%20112)%20rotate(-20)%20scale(1.98)%20translate(-12%20-12)'%20d%3D'M4%206h16v14H4z%20M4%2010h16%20M8%203v4%20M16%203v4%20M8%2014h2%20M12%2014h2%20M8%2017h2'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(364%20119)%20rotate(12)%20scale(2.31)%20translate(-12%20-12)'%20d%3D'M12%204v16%20M7%2020h10%20M5%207h14%20M5%207l-2.5%206a2.5%202.5%200%200%200%205%200z%20M19%207l-2.5%206a2.5%202.5%200%200%200%205%200z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(445%20122)%20rotate(0)%20scale(1.33)%20translate(-12%20-12)'%20d%3D'M8%204h8v3H8z%20M6%205H5v16h14V5h-1%20M9%2014l2%202%204-4'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(34%20196)%20rotate(1)%20scale(1.25)%20translate(-12%20-12)'%20d%3D'M14%203H7a2%202%200%200%200-2%202v14a2%202%200%200%200%202%202h10a2%202%200%200%200%202-2V8z%20M14%203v5h5%20M9%2013h6%20M9%2017h4'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(128%20195)%20rotate(3)%20scale(1.92)%20translate(-12%20-12)'%20d%3D'M21%208l-9-5-9%205v8l9%205%209-5V8z%20M3%208l9%205%209-5%20M12%2013v8'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(207%20201)%20rotate(-20)%20scale(2.34)%20translate(-12%20-12)'%20d%3D'M3%2013h8v8H3z%20M13%2013h8v8h-8z%20M8%204h8v8H8z%20M7%2013v3%20M17%2013v3%20M12%204v3'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(283%20199)%20rotate(5)%20scale(1.37)%20translate(-12%20-12)'%20d%3D'M19%205L5%2019%20M7.5%209a2%202%200%201%200%200-4%202%202%200%200%200%200%204z%20M16.5%2019a2%202%200%201%200%200-4%202%202%200%200%200%200%204z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(359%20203)%20rotate(-16)%20scale(1.76)%20translate(-12%20-12)'%20d%3D'M3%206h18v12H3z%20M3%207l9%206%209-6'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(445%20208)%20rotate(-19)%20scale(2.30)%20translate(-12%20-12)'%20d%3D'M21%203L3%2010l7%203%203%207z%20M10%2013l5-5'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(32%20287)%20rotate(13)%20scale(2.26)%20translate(-12%20-12)'%20d%3D'M6%203h12v18l-3-2-3%202-3-2-3%202z%20M9%208h6%20M9%2012h6'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(126%20271)%20rotate(-22)%20scale(1.27)%20translate(-12%20-12)'%20d%3D'M7%2011v9H4v-9z%20M7%2011l4-7c1.5%200%202.500%201%202%203l-.5%203h5c1.5%200%202.300%201.200%202%202.500l-1.5%206c-.3%201-1%201.500-2%201.500H7'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(193%20280)%20rotate(-9)%20scale(2.03)%20translate(-12%20-12)'%20d%3D'M12%2021a9%209%200%201%200%200-18%209%209%200%200%200%200%2018z%20M12%207v5l3%202'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(273%20278)%20rotate(-14)%20scale(1.79)%20translate(-12%20-12)'%20d%3D'M12%2021a9%209%200%201%200%200-18%209%209%200%200%200%200%2018z%20M14.5%209.5c-.5-1-1.5-1.5-2.5-1.5-1.5%200-2.5.9-2.5%202s1%201.7%202.5%202%202.5.9%202.5%202-1%202-2.5%202c-1%200-2-.5-2.5-1.5%20M12%206.5V8%20M12%2016v1.5'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(357%20271)%20rotate(-18)%20scale(1.43)%20translate(-12%20-12)'%20d%3D'M4%2020h16%20M7%2020v-6%20M12%2020V8%20M17%2020v-9'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(440%20273)%20rotate(-6)%20scale(2.29)%20translate(-12%20-12)'%20d%3D'M12%2021s7-6%207-11a7%207%200%201%200-14%200c0%205%207%2011%207%2011z%20M12%2012a2%202%200%201%200%200-4%202%202%200%200%200%200%204z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(49%20354)%20rotate(-1)%20scale(2.05)%20translate(-12%20-12)'%20d%3D'M4%206v12%20M7%206v12%20M10%206v9%20M13%206v12%20M16%206v9%20M20%206v12'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(129%20365)%20rotate(-14)%20scale(2.28)%20translate(-12%20-12)'%20d%3D'M2%206h11v10H2z%20M13%209h4l3%203v4h-7%20M6.5%2019a1.5%201.5%200%201%200%200-3%201.5%201.5%200%200%200%200%203z%20M16.5%2019a1.5%201.5%200%201%200%200-3%201.5%201.5%200%200%200%200%203z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(202%20358)%20rotate(3)%20scale(1.43)%20translate(-12%20-12)'%20d%3D'M4%205h16v11H9l-5%204z%20M8%209h8%20M8%2012h5'%2F%3E%3Ctext%20transform%3D'rotate(7%20320%20366)'%20x%3D'320'%20y%3D'366'%20text-anchor%3D'middle'%20font-family%3D'Inter%2CSegoe%20UI%2CArial%2Csans-serif'%20font-size%3D'27'%20font-weight%3D'700'%20letter-spacing%3D'-.5'%20stroke%3D'none'%20fill%3D'%239AA7B2'%20fill-opacity%3D'0'%3EOmni%3Ctspan%20fill%3D'%238CCBD8'%20fill-opacity%3D'0'%3EFlow%3C%2Ftspan%3E%3C%2Ftext%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(437%20366)%20rotate(-19)%20scale(1.43)%20translate(-12%20-12)'%20d%3D'M12%203l8%203v6c0%205-3.5%208-8%209-4.5-1-8-4-8-9V6z%20M9%2012l2%202%204-4'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(44%20435)%20rotate(-16)%20scale(1.26)%20translate(-12%20-12)'%20d%3D'M3%204h2l2.5%2011h10l2-8H6%20M9%2020a1%201%200%201%200%200-2%201%201%200%200%200%200%202z%20M17%2020a1%201%200%201%200%200-2%201%201%200%200%200%200%202z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(125%20443)%20rotate(21)%20scale(1.81)%20translate(-12%20-12)'%20d%3D'M3%206h18v12H3z%20M3%2010h18%20M7%2015h4'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(203%20434)%20rotate(2)%20scale(2.16)%20translate(-12%20-12)'%20d%3D'M3%2012V4h8l10%2010-8%208z%20M7.5%208h.01'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(271%20438)%20rotate(-2)%20scale(1.44)%20translate(-12%20-12)'%20d%3D'M12%2021a9%209%200%201%200%200-18%209%209%200%200%200%200%2018z%20M8.5%2012l2.5%202.5%204.5-5'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(355%20431)%20rotate(20)%20scale(1.98)%20translate(-12%20-12)'%20d%3D'M12%2012a4%204%200%201%200%200-8%204%204%200%200%200%200%208z%20M4%2021c0-4%204-6%208-6s8%202%208%206'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(439%20434)%20rotate(-11)%20scale(2.32)%20translate(-12%20-12)'%20d%3D'M5%2021V4h9v17%20M14%209h5v12%20M8%208h3%20M8%2012h3%20M8%2016h3%20M3%2021h18'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(12%2012)%20rotate(43)%20scale(0.74)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(88%2012)%20rotate(70)%20scale(1.09)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(158%2012)%20rotate(81)%20scale(1.16)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(241%2012)%20rotate(125)%20scale(1.17)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(320%2012)%20rotate(298)%20scale(0.84)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(404%2012)%20rotate(270)%20scale(1.20)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(12%2077)%20rotate(7)%20scale(0.80)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(76%2084)%20rotate(357)%20scale(0.85)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(165%2081)%20rotate(259)%20scale(0.91)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(236%2078)%20rotate(247)%20scale(0.84)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(323%2084)%20rotate(44)%20scale(1.13)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(404%2078)%20rotate(194)%20scale(1.15)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(12%20159)%20rotate(332)%20scale(0.80)%20translate(-12%20-12)'%20d%3D'M12%206l2%204%204%202-4%202-2%204-2-4-4-2%204-2z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(77%20157)%20rotate(205)%20scale(1.13)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(166%20159)%20rotate(332)%20scale(0.73)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(240%20157)%20rotate(215)%20scale(0.94)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(318%20158)%20rotate(222)%20scale(0.85)%20translate(-12%20-12)'%20d%3D'M2%2012c3-4%205-4%208%200s5%204%208%200%203-3%204-3'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(400%20166)%20rotate(295)%20scale(1.00)%20translate(-12%20-12)'%20d%3D'M12%206l2%204%204%202-4%202-2%204-2-4-4-2%204-2z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(12%20247)%20rotate(65)%20scale(0.86)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(86%20245)%20rotate(6)%20scale(0.73)%20translate(-12%20-12)'%20d%3D'M2%2012h14%20M18%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(165%20243)%20rotate(200)%20scale(1.18)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(245%20237)%20rotate(0)%20scale(0.96)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(317%20246)%20rotate(197)%20scale(0.91)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(403%20239)%20rotate(208)%20scale(0.91)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(12%20316)%20rotate(254)%20scale(1.11)%20translate(-12%20-12)'%20d%3D'M12%2010v10%20M10%208a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(79%20317)%20rotate(211)%20scale(1.03)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(162%20320)%20rotate(321)%20scale(0.91)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(246%20328)%20rotate(66)%20scale(0.96)%20translate(-12%20-12)'%20d%3D'M12%206l2%204%204%202-4%202-2%204-2-4-4-2%204-2z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(317%20320)%20rotate(176)%20scale(0.87)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(401%20319)%20rotate(255)%20scale(0.82)%20translate(-12%20-12)'%20d%3D'M2%2012h14%20M18%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(12%20407)%20rotate(102)%20scale(1.10)%20translate(-12%20-12)'%20d%3D'M12%2016a4%204%200%201%200%200-8%204%204%200%200%200%200%208z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(84%20402)%20rotate(339)%20scale(0.93)%20translate(-12%20-12)'%20d%3D'M5%2018l6-6h6%20M19%2012a2%202%200%201%200%204%200%202%202%200%200%200-4%200z%20M1%2018a2%202%200%201%200%204%200%202%202%200%200%200-4%200z'%2F%3E%3Cpath%20stroke%3D'%239AA7B2'%20stroke-opacity%3D'.15'%20transform%3D'translate(162%20398)%20rotate(220)%20scale(1.06)%20translate(-12%20-12)'%20d%3D'M12%205v5%20M12%2014v5%20M5%2012h5%20M14%2012h5'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(238%20405)%20rotate(252)%20scale(0.97)%20translate(-12%20-12)'%20d%3D'M12%206l2%204%204%202-4%202-2%204-2-4-4-2%204-2z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(324%20407)%20rotate(78)%20scale(0.88)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3Cpath%20stroke%3D'%238CCBD8'%20stroke-opacity%3D'.26'%20transform%3D'translate(408%20398)%20rotate(325)%20scale(1.06)%20translate(-12%20-12)'%20d%3D'M8%208h8v8H8z'%2F%3E%3C%2Fsvg%3E"); }
    .cnv-dia { display: flex; align-items: center; gap: 12px; margin: 12px 0 8px; font-family: var(--fonte-mono); font-size: 12px; letter-spacing: .12em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-dia::before { content: ''; flex: 1; height: 1px; background: linear-gradient(to right, transparent, var(--borda-forte)); }
    .cnv-dia::after { content: ''; flex: 1; height: 1px; background: linear-gradient(to left, transparent, var(--borda-forte)); }
    .cnv-msg { display: flex; align-items: flex-start; gap: 7px; max-width: min(72%, 540px); margin-top: 2px; animation: cnv-chegar .18s ease-out; }
    .cnv-novo { margin-top: 8px; }
    .cnv-minha { align-self: flex-end; flex-direction: row-reverse; }
    .cnv-balao { min-width: 0; padding: 6px 11px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-elevada); box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
    .cnv-balao.cnv-primeira { border-top-left-radius: 3px; }
    .cnv-minha .cnv-balao { border-color: color-mix(in srgb, var(--acao) 30%, transparent); background: color-mix(in srgb, var(--acao) 18%, var(--superficie-elevada)); }
    .cnv-minha .cnv-balao.cnv-primeira { border-top-left-radius: 10px; border-top-right-radius: 3px; }
    .cnv-autor { display: block; font-size: 13px; font-weight: 650; color: var(--tinta-2); }
    .cnv-texto { margin: 0; font-size: 14.5px; line-height: 1.42; white-space: pre-wrap; overflow-wrap: anywhere; }
    .cnv-hora { float: right; display: inline-flex; align-items: center; gap: 3px; margin: 5px 0 0 12px; font-family: var(--fonte-mono); font-size: 11.5px; line-height: 1; color: var(--tinta-2); }
    .cnv-check { font-size: 13.5px; color: var(--acao); }
    .cnv-coluna { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
    .cnv-minha .cnv-coluna { align-items: flex-end; }
    .cnv-citou { border-color: var(--acao); box-shadow: 0 0 0 2px var(--ciano-fundo); }
    .cnv-mencao { padding: 0 3px; border-radius: 4px; background: var(--ciano-fundo); color: var(--acao); font-weight: 600; }
    .cnv-reacoes { display: flex; flex-wrap: wrap; gap: 4px; }
    .cnv-reacao { display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 8px; border: 1px solid var(--borda); border-radius: 999px; background: var(--superficie-elevada); color: var(--tinta); font: inherit; font-size: 13.5px; cursor: pointer; animation: cnv-reagiu .22s cubic-bezier(.2, .9, .3, 1.3); transition: border-color .15s var(--curva), background .15s var(--curva); }
    .cnv-reacao b { font-size: 12.5px; font-weight: 600; color: var(--tinta-2); }
    .cnv-reacao:hover { border-color: var(--acao); }
    .cnv-reacao-minha { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda)); background: var(--ciano-fundo); }
    .cnv-reacao-minha b { color: var(--acao); }
    .cnv-fora { position: fixed; inset: 0; z-index: 40; }
    .cnv-reagir-ancora { position: relative; flex: none; align-self: center; }
    .cnv-reagir { width: 28px; height: 28px; display: grid; place-items: center; border: 1px solid var(--borda); border-radius: 50%; background: var(--superficie-elevada); font-size: 14px; line-height: 1; cursor: pointer; opacity: 0; filter: grayscale(1); transition: opacity .15s var(--curva), filter .15s var(--curva), border-color .15s var(--curva); }
    .cnv-msg:hover .cnv-reagir, .cnv-reagir:focus-visible, .cnv-reagir[aria-expanded="true"] { opacity: 1; }
    .cnv-reagir:hover, .cnv-reagir[aria-expanded="true"] { filter: none; border-color: var(--acao); }
    .cnv-rapidas { position: absolute; z-index: 41; bottom: calc(100% + 6px); left: 50%; translate: -50% 0; display: flex; gap: 2px; padding: 4px 6px; border: 1px solid var(--borda-forte); border-radius: 999px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); transform-origin: bottom center; }
    .cnv-minha .cnv-rapidas { left: auto; right: -6px; translate: none; transform-origin: bottom right; }
    .cnv-rapidas button, .cnv-emojis button { width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 8px; background: transparent; font-size: 19px; line-height: 1; cursor: pointer; transition: background .12s var(--curva), scale .12s var(--curva); }
    .cnv-rapidas button:hover, .cnv-emojis button:hover { background: var(--hover); scale: 1.18; }
    .cnv-carregando { margin: auto; color: var(--tinta-2); }
    .cnv-ola { margin: auto; max-width: 320px; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 22px 26px; border: 1px solid var(--borda); border-radius: 16px; background: var(--superficie-solida); text-align: center; color: var(--tinta-2); font-size: 14.5px; animation: cnv-chegar .35s var(--curva); }
    .cnv-ola strong { color: var(--tinta); font-weight: 600; }
    .cnv-ola-icone { width: 46px; height: 46px; display: grid; place-items: center; margin-bottom: 4px; border-radius: 13px; background: var(--ciano-fundo); color: var(--acao); font-size: 21px; }
    .cnv-escrever { position: relative; display: flex; align-items: flex-end; gap: 2px; margin-top: 12px; padding: 4px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-solida); transition: border-color .2s var(--curva), box-shadow .2s var(--curva); }
    .cnv-escrever:focus-within { border-color: color-mix(in srgb, var(--acao) 55%, var(--borda-forte)); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .cnv-escrever textarea { flex: 1; min-width: 120px; min-height: 40px; max-height: 140px; padding: 10px 10px; border: 0; background: transparent; color: var(--tinta); font: inherit; font-size: 15px; line-height: 1.35; resize: none; outline: none; field-sizing: content; }
    .cnv-ferramenta { width: 36px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: 10px; background: transparent; color: var(--tinta-2); font-size: 17px; line-height: 1; cursor: pointer; filter: grayscale(1); transition: background .15s var(--curva), filter .15s var(--curva), color .15s var(--curva); }
    .cnv-ferramenta:hover, .cnv-ferramenta[aria-expanded="true"] { background: var(--hover); color: var(--acao); filter: none; }
    .cnv-arroba { font-size: 18px; font-weight: 600; filter: none; }
    .cnv-emojis { position: absolute; z-index: 41; left: 0; bottom: calc(100% + 8px); width: min(340px, 100%); max-height: 300px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; padding: 10px; border: 1px solid var(--borda-forte); border-radius: 14px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); scrollbar-width: thin; transform-origin: bottom left; }
    .cnv-emojis div { display: grid; grid-template-columns: repeat(auto-fill, 34px); gap: 2px; }
    .cnv-emojis-grupo { margin: 6px 2px 2px; font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .cnv-emojis-grupo:first-child { margin-top: 0; }
    .cnv-sugestoes { position: absolute; z-index: 41; left: 0; bottom: calc(100% + 8px); width: min(340px, 100%); margin: 0; padding: 4px; list-style: none; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); transform-origin: bottom left; }
    .cnv-sugestoes li { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-radius: 8px; cursor: pointer; }
    .cnv-sugestao-ativa { background: var(--hover); }
    .cnv-sugestao-nome { flex: 1; min-width: 0; font-size: 14.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cnv-enviar { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border: 0; border-radius: 12px; background: var(--neutro-fundo); color: var(--tinta-2); font-size: 16px; cursor: pointer; transition: background .18s ease, color .18s ease, opacity .18s ease; }
    .cnv-enviar.cnv-pronto { background: var(--primario); color: var(--primario-texto); }
    .cnv-enviar.cnv-pronto:hover:not(:disabled) { background: var(--primario-hover); }
    .cnv-enviar:disabled:not(.cnv-pronto) { cursor: default; }
    .cnv-dica { padding-top: 6px; font-size: 12.5px; color: var(--tinta-2); }
    @keyframes cnv-reagiu { from { opacity: 0; scale: .6; } }
    @keyframes cnv-chegar { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .cnv-msg, .cnv-ola, .cnv-reacao { animation: none; } .cnv-lista { scroll-behavior: auto; } }
  `,
})
export class ConversaSolicitacao implements OnInit {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);
  readonly idSolicitacao = input.required<number>();
  readonly visivel = input(false);
  readonly naoLidasIniciais = input(0);
  readonly naoLidas = output<number>();

  protected readonly iniciais = iniciais;
  protected readonly participantes = signal<Participante[]>([]);
  protected readonly mensagens = signal<Mensagem[]>([]);
  protected readonly carregado = signal(false);
  protected readonly texto = signal('');
  protected readonly enviando = signal(false);
  private readonly pendentes = signal(0);
  private readonly auth = inject(AuthService);
  protected readonly eu = computed(() => this.auth.usuario()?.id ?? 0);
  protected readonly rapidas = RAPIDAS;
  protected readonly grupos = EMOJIS;
  protected readonly reagindo = signal<number | null>(null);
  protected readonly emojisAberto = signal(false);
  protected readonly mencao = signal<{ inicio: number; termo: string } | null>(null);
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
    inject(DestroyRef).onDestroy(() => clearInterval(this.relogio));
    effect(() => {
      if (this.visivel()) untracked(() => this.lendo(true));
    });
    effect(() => {
      this.idSolicitacao();
      untracked(() => this.reiniciar());
    });
    afterNextRender(() => this.rolarParaFim(false));
  }

  ngOnInit(): void {
    this.relogio = setInterval(() => this.buscar(false), INTERVALO);
  }

  private reiniciar(): void {
    this.mensagens.set([]);
    this.participantes.set([]);
    this.carregado.set(false);
    this.pendentes.set(this.naoLidasIniciais());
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
      await this.servico.reagir(this.idSolicitacao(), idMensagem, emoji);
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
    if (!texto || this.enviando()) return;
    this.enviando.set(true);
    try {
      const mencionados = this.participantes().filter(p => texto.includes(`@${p.nome}`)).map(p => p.id);
      await this.servico.enviarMensagem(this.idSolicitacao(), texto, mencionados);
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
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.enviando.set(false);
    }
  }

  protected lendo(forcar = false): void {
    if (!this.visivel() && !forcar) return;
    const ultima = this.mensagens().at(-1);
    if (this.pendentes() > 0 && ultima) {
      this.pendentes.set(0);
      this.naoLidas.emit(0);
      this.servico.marcarLidas(this.idSolicitacao(), ultima.id).catch(() => {});
    }
  }

  private async buscar(inicial: boolean): Promise<void> {
    try {
      const ultima = this.mensagens().at(-1)?.id ?? 0;
      const conversa = await this.servico.conversa(this.idSolicitacao(), inicial ? 0 : ultima);
      this.participantes.set(conversa.participantes);
      this.reacoes.set(conversa.reacoes ?? []);
      if (inicial) {
        this.mensagens.set(conversa.mensagens);
      } else if (conversa.mensagens.length) {
        const perto = this.pertoDoFim();
        this.mensagens.update(atual => [...atual, ...conversa.mensagens.filter(m => m.id > ultima)]);
        const deOutros = conversa.mensagens.filter(m => !m.minha).length;
        if (deOutros) {
          this.pendentes.update(n => n + deOutros);
          this.naoLidas.emit(this.pendentes());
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
