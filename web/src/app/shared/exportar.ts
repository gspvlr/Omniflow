import { Component, inject, input, signal } from '@angular/core';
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

function nomeArquivo(nome: string, extensao: string): string {
  return `${nome}-${new Date().toLocaleDateString('sv-SE')}.${extensao}`;
}

async function baixarXlsx(dados: Exportacao): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const larguras = dados.cabecalhos.map((c, i) =>
    Math.min(50, Math.max(c.length, ...dados.linhas.map(l => String(l[i] ?? '').length)) + 2));
  const planilha: SheetData = [
    dados.cabecalhos.map(c => ({ value: c, fontWeight: 'bold' as const, backgroundColor: '#E5F1F4' })),
    ...dados.linhas.map(l => l.map(v => ({ value: v ?? undefined }))),
  ];
  await writeXlsxFile(
    planilha,
    { columns: larguras.map(width => ({ width })), stickyRowsCount: 1 },
  ).toFile(nomeArquivo(dados.nome, 'xlsx'));
}

async function baixarPdf(dados: Exportacao): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const gerado = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 111, 128);
  doc.text(dados.titulo, 40, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(91, 102, 112);
  doc.text(`Omniflow · gerado em ${gerado} · ${dados.linhas.length} ${dados.linhas.length === 1 ? 'linha' : 'linhas'}`, 40, 58);
  autoTable(doc, {
    startY: 72,
    head: [dados.cabecalhos],
    body: dados.linhas.map(l => l.map(v => (v === null || v === undefined ? '' : String(v)))),
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5, textColor: [34, 39, 43], lineColor: [226, 230, 233], lineWidth: 0.5 },
    headStyles: { fillColor: [229, 241, 244], textColor: [30, 111, 128], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 251] },
    margin: { left: 40, right: 40 },
    didDrawPage: data => {
      doc.setFontSize(8);
      doc.setTextColor(91, 102, 112);
      doc.text(`Página ${data.pageNumber}`, doc.internal.pageSize.getWidth() - 40, doc.internal.pageSize.getHeight() - 20, { align: 'right' });
    },
  });
  doc.save(nomeArquivo(dados.nome, 'pdf'));
}

@Component({
  selector: 'of-exportar',
  imports: [Icone],
  template: `
    <span class="exp">
      <button type="button" class="btn" [disabled]="desabilitado() || gerando()" [attr.aria-expanded]="aberto()" aria-haspopup="menu"
        title="Baixa exatamente as linhas da aba e dos filtros atuais" (click)="aberto.set(!aberto())">
        <of-icone nome="baixar" /> {{ gerando() ? 'Gerando…' : 'Exportar' }} <of-icone class="exp-seta" nome="direita" />
      </button>
      @if (aberto()) {
        <span class="exp-fora" (click)="aberto.set(false)" aria-hidden="true"></span>
        <span class="exp-menu pop-entrar" role="menu" (keydown.escape)="aberto.set(false)">
          <span class="exp-rotulo">Exportar a visão atual</span>
          @for (f of formatos; track f.id) {
            <button type="button" role="menuitem" (click)="exportar(f.id)">
              <of-icone class="exp-icone" [nome]="f.icone" />
              <span class="exp-txt"><strong>{{ f.nome }}</strong><small>{{ f.dica }}</small></span>
            </button>
          }
        </span>
      }
    </span>
  `,
  styles: `
    .exp { position: relative; display: inline-flex; }
    .exp-seta { font-size: 12.5px; transform: rotate(90deg); }
    .exp-fora { position: fixed; inset: 0; z-index: 40; }
    .exp-menu { position: absolute; z-index: 41; top: calc(100% + 6px); right: 0; width: 280px; display: flex; flex-direction: column; gap: 2px; padding: 6px; border: 1px solid var(--borda-forte); border-radius: 12px; background: var(--superficie-elevada); box-shadow: var(--sombra-elevada); }
    .exp-rotulo { padding: 6px 8px 4px; font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    .exp-menu button { display: flex; align-items: flex-start; gap: 12px; padding: 9px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: background .15s var(--curva); }
    .exp-menu button:hover, .exp-menu button:focus-visible { background: var(--hover); outline: none; }
    .exp-icone { flex: none; margin-top: 1px; font-size: 19px; color: var(--tinta-2); transition: color .15s var(--curva); }
    .exp-menu button:hover .exp-icone, .exp-menu button:focus-visible .exp-icone { color: var(--acao); }
    .exp-txt { display: flex; flex-direction: column; }
    .exp-txt strong { font-size: 14.5px; font-weight: 600; }
    .exp-txt small { font-size: 13px; color: var(--tinta-2); }
    @media (max-width: 600px) { .exp-menu { position: fixed; left: 16px; right: 16px; top: auto; bottom: 16px; width: auto; } }
  `,
})
export class Exportar {
  private readonly avisos = inject(AvisosService);
  readonly dados = input.required<() => Exportacao>();
  readonly desabilitado = input(false);
  protected readonly aberto = signal(false);
  protected readonly gerando = signal(false);
  protected readonly formatos: { id: Formato; icone: NomeIcone; nome: string; dica: string }[] = [
    { id: 'xlsx', icone: 'planilha', nome: 'Excel', dica: 'Planilha com colunas ajustadas' },
    { id: 'pdf', icone: 'relatorio', nome: 'PDF', dica: 'Relatório pronto para imprimir' },
    { id: 'csv', icone: 'csv', nome: 'CSV', dica: 'Texto separado por ponto e vírgula' },
  ];

  protected async exportar(formato: Formato): Promise<void> {
    this.aberto.set(false);
    this.gerando.set(true);
    try {
      const dados = this.dados()();
      if (formato === 'csv') baixarCsv(dados.nome, dados.cabecalhos, dados.linhas);
      else if (formato === 'xlsx') await baixarXlsx(dados);
      else await baixarPdf(dados);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.gerando.set(false);
    }
  }
}
