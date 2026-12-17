import { Component, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { caixaSemZoom, telaSemZoom } from '../core/aparencia';
import { AuthService } from '../core/auth';
import { AvisosService } from '../core/avisos';
import { Icone, NomeIcone } from './icone';
import { baixarCsv } from './lista';
import type { SheetData } from 'write-excel-file/browser';

export type Valor = string | number | null | undefined;

export interface Exportacao {
  nome: string;
  titulo: string;
  cabecalhos: string[];
  linhas: Valor[][];
}

type Formato = 'csv' | 'xlsx' | 'pdf';

export const ACAO: [number, number, number] = [43, 107, 120];
export const TINTA: [number, number, number] = [42, 47, 51];
export const TINTA_2: [number, number, number] = [93, 102, 110];
export const BORDA: [number, number, number] = [236, 236, 237];
export const CIANO = '#55D8F2';

function nomeArquivo(nome: string, extensao: string): string {
  return `${nome}-${new Date().toLocaleDateString('sv-SE')}.${extensao}`;
}

function ehMoeda(cabecalho: string): boolean {
  return /R\$|^Total|^Valor/.test(cabecalho);
}

function geradoEm(): string {
  return new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function rodapeTexto(dados: Exportacao, usuario: string): string {
  return `Gerado em ${geradoEm()}${usuario ? ' por ' + usuario : ''} · ${dados.linhas.length} ${dados.linhas.length === 1 ? 'registro' : 'registros'}`;
}

export async function carregarSimbolo(): Promise<string | null> {
  try {
    const blob = await (await fetch('simbolo.png')).blob();
    return await new Promise(resolve => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(leitor.result as string);
      leitor.onerror = () => resolve(null);
      leitor.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

async function baixarXlsx(dados: Exportacao, usuario: string): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const moeda = dados.cabecalhos.map(ehMoeda);
  const larguras = dados.cabecalhos.map((c, i) =>
    Math.min(50, Math.max(c.length, ...dados.linhas.map(l => String(l[i] ?? '').length)) + 2));
  const vazia = dados.cabecalhos.map(() => null);
  const planilha: SheetData = [
    [{ value: 'OmniFlow', fontWeight: 'bold' as const, fontSize: 16, textColor: '#2B6B78' }, ...vazia.slice(1)],
    [{ value: dados.titulo, fontWeight: 'bold' as const, fontSize: 13, textColor: '#2A2F33' }, ...vazia.slice(1)],
    [{ value: rodapeTexto(dados, usuario), textColor: '#5D666E' }, ...vazia.slice(1)],
    vazia,
    dados.cabecalhos.map(c => ({ value: c, fontWeight: 'bold' as const, textColor: '#FFFFFF', backgroundColor: '#2B6B78', borderColor: '#2B6B78', borderStyle: 'thin' as const })),
    ...dados.linhas.map((l, n) => l.map((v, i) => ({
      value: v ?? undefined,
      format: moeda[i] && typeof v === 'number' ? '#,##0.00' : undefined,
      backgroundColor: n % 2 ? '#F1F3F5' : undefined,
    }))),
  ];
  await writeXlsxFile(
    planilha,
    { columns: larguras.map(width => ({ width })), stickyRowsCount: 5, sheet: 'Omniflow' },
  ).toFile(nomeArquivo(dados.nome, 'xlsx'));
}

async function baixarPdf(dados: Exportacao, usuario: string): Promise<void> {
  const [{ jsPDF }, { default: autoTable }, simbolo] = await Promise.all([import('jspdf'), import('jspdf-autotable'), carregarSimbolo()]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  const moeda = dados.cabecalhos.map(ehMoeda);
  const texto = (v: Valor, i: number): string =>
    v === null || v === undefined ? '' : typeof v === 'number' ? v.toLocaleString('pt-BR', moeda[i] ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) : String(v);
  const rodape = rodapeTexto(dados, usuario);

  const cabecalho = () => {
    let x = 40;
    if (simbolo) {
      doc.addImage(simbolo, 'PNG', x, 26, 40, 26);
      x += 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...TINTA);
    doc.text('Omni', x, 45);
    doc.setTextColor(CIANO);
    doc.text('Flow', x + doc.getTextWidth('Omni'), 45);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...ACAO);
    doc.text(dados.titulo, largura - 40, 40, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...TINTA_2);
    doc.text(rodape, largura - 40, 54, { align: 'right' });
    doc.setDrawColor(...ACAO);
    doc.setLineWidth(1.2);
    doc.line(40, 66, largura - 40, 66);
  };

  autoTable(doc, {
    startY: 80,
    head: [dados.cabecalhos],
    body: dados.linhas.map(l => l.map(texto)),
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5, textColor: TINTA, lineColor: BORDA, lineWidth: { bottom: 0.5 } },
    headStyles: { fillColor: ACAO, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [241, 243, 245] },
    columnStyles: Object.fromEntries(moeda.flatMap((m, i) => (m ? [[i, { halign: 'right' as const }]] : []))),
    margin: { top: 80, left: 40, right: 40, bottom: 40 },
    didDrawPage: () => cabecalho(),
  });

  const paginas = doc.getNumberOfPages();
  for (let n = 1; n <= paginas; n++) {
    doc.setPage(n);
    doc.setDrawColor(...BORDA);
    doc.setLineWidth(0.5);
    doc.line(40, altura - 30, largura - 40, altura - 30);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...TINTA_2);
    doc.text('Omniflow · Gestão de compras', 40, altura - 18);
    doc.text(`Página ${n} de ${paginas}`, largura - 40, altura - 18, { align: 'right' });
  }
  doc.save(nomeArquivo(dados.nome, 'pdf'));
}

@Component({
  selector: 'of-exportar',
  imports: [Icone],
  template: `
    <span class="exp">
      <button #bt type="button" class="btn" [disabled]="desabilitado() || gerando()" [attr.aria-expanded]="aberto()" aria-haspopup="menu"
        title="Baixa exatamente as linhas da aba e dos filtros atuais" (click)="alternar()">
        <of-icone nome="baixar" /> {{ gerando() ? 'Gerando…' : 'Exportar' }} <of-icone class="exp-seta" nome="direita" />
      </button>
      <div #pop popover class="exp-menu" role="menu" (toggle)="aberto.set($any($event).newState === 'open')">
        <span class="exp-rotulo">Exportar a visão atual</span>
        @for (f of formatos; track f.id) {
          <button type="button" role="menuitem" (click)="exportar(f.id)">
            <of-icone class="exp-icone" [nome]="f.icone" />
            <span class="exp-txt"><strong>{{ f.nome }}</strong><small>{{ f.dica }}</small></span>
          </button>
        }
      </div>
    </span>
  `,
  styles: `
    .exp { position: relative; display: inline-flex; }
    .exp-seta { font-size: 12.5px; transform: rotate(90deg); }
    .exp-menu { position: fixed; inset: auto; margin: 0; width: min(280px, calc(100vw / var(--zoom, 1) - 20px)); max-height: calc(var(--vvh, 100dvh) - 20px); overflow-y: auto; flex-direction: column; gap: 2px; padding: 6px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); color: var(--tinta); box-shadow: var(--sombra-elevada); }
    .exp-menu:popover-open { display: flex; animation: pop-entrar var(--dur-pop) var(--curva) backwards; }
    .exp-rotulo { padding: 6px 8px 4px; font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .exp-menu button { display: flex; align-items: flex-start; gap: 12px; padding: 9px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: background var(--t-2) var(--curva); }
    .exp-menu button:hover, .exp-menu button:focus-visible { background: var(--hover); outline: none; }
    .exp-icone { flex: none; margin-top: 1px; font-size: 19px; color: var(--tinta-2); transition: color var(--t-2) var(--curva); }
    .exp-menu button:hover .exp-icone, .exp-menu button:focus-visible .exp-icone { color: var(--acao); }
    .exp-txt { display: flex; flex-direction: column; }
    .exp-txt strong { font-size: 14.5px; font-weight: 600; }
    .exp-txt small { font-size: 13px; color: var(--tinta-2); }
    @media (max-width: 600px) { .exp-menu { left: 10px !important; right: 10px; top: auto !important; bottom: max(10px, env(safe-area-inset-bottom)); width: auto; max-width: none; } }
  `,
})
export class Exportar {
  private readonly avisos = inject(AvisosService);
  private readonly auth = inject(AuthService);
  readonly dados = input.required<() => Exportacao>();
  readonly desabilitado = input(false);
  private readonly bt = viewChild.required<ElementRef<HTMLElement>>('bt');
  private readonly pop = viewChild.required<ElementRef<HTMLElement>>('pop');
  protected readonly aberto = signal(false);
  protected readonly gerando = signal(false);
  protected readonly formatos: { id: Formato; icone: NomeIcone; nome: string; dica: string }[] = [
    { id: 'xlsx', icone: 'planilha', nome: 'Excel', dica: 'Planilha com a marca e valores prontos para somar' },
    { id: 'pdf', icone: 'relatorio', nome: 'PDF', dica: 'Relatório com logo, pronto para imprimir' },
    { id: 'csv', icone: 'csv', nome: 'CSV', dica: 'Só os dados, para importar em outro sistema' },
  ];

  protected alternar(): void {
    const pop = this.pop().nativeElement;
    if (pop.matches(':popover-open')) {
      pop.hidePopover();
      return;
    }
    pop.showPopover();
    const caixa = caixaSemZoom(this.bt().nativeElement);
    const tela = telaSemZoom();
    pop.style.top = `${Math.max(8, Math.min(caixa.bottom + 6, tela.altura - pop.offsetHeight - 8))}px`;
    pop.style.left = `${Math.max(8, Math.min(caixa.right - pop.offsetWidth, tela.largura - pop.offsetWidth - 8))}px`;
  }

  protected async exportar(formato: Formato): Promise<void> {
    this.pop().nativeElement.hidePopover();
    this.gerando.set(true);
    try {
      const dados = this.dados()();
      if (formato === 'csv') baixarCsv(dados.nome, dados.cabecalhos, dados.linhas);
      else if (formato === 'xlsx') await baixarXlsx(dados, this.auth.usuario()?.nome ?? '');
      else await baixarPdf(dados, this.auth.usuario()?.nome ?? '');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.gerando.set(false);
    }
  }
}
