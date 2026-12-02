import { ACAO, BORDA, carregarSimbolo, CIANO, TINTA, TINTA_2 } from '../../shared/exportar';
import { formatarCnpj, formatarDocumento, formatarMoeda } from '../../shared/formatos';
import { numeroOc, numeroSc, situacoesOrdem } from '../../shared/situacoes';
import { OrdemCompleta } from './ordens.service';

type Cor = [number, number, number];

const COR_SITUACAO: Record<string, Cor> = {
  E: ACAO, A: [107, 79, 199], F: ACAO, C: [19, 128, 94], D: [138, 90, 0], N: [194, 55, 75], R: [19, 128, 94], X: TINTA_2,
};

function data(iso: string | null, comHora = false): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  return comHora ? `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : d.toLocaleDateString('pt-BR');
}

export async function baixarOrdemPdf(o: OrdemCompleta): Promise<void> {
  const [{ jsPDF }, { default: autoTable }, simbolo] = await Promise.all([import('jspdf'), import('jspdf-autotable'), carregarSimbolo()]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  const m = 40;
  const util = largura - m * 2;
  const fonte = (tamanho: number, estilo: 'normal' | 'bold' = 'normal', cor: Cor = TINTA) => {
    doc.setFont('helvetica', estilo);
    doc.setFontSize(tamanho);
    doc.setTextColor(...cor);
  };
  const titulo = (texto: string, y: number) => {
    fonte(11, 'bold');
    doc.text(texto, m, y);
    doc.setDrawColor(...BORDA);
    doc.setLineWidth(0.8);
    doc.line(m, y + 7, largura - m, y + 7);
  };

  let x = m;
  if (simbolo) {
    doc.addImage(simbolo, 'PNG', x, 34, 46, 30);
    x += 54;
  }
  fonte(20, 'bold');
  doc.text('Omni', x, 56);
  doc.setTextColor(CIANO);
  doc.text('Flow', x + doc.getTextWidth('Omni'), 56);

  fonte(19, 'bold');
  doc.text('ORDEM DE COMPRA', largura - m, 54, { align: 'right' });
  fonte(10.5, 'bold', ACAO);
  doc.text(numeroOc(o.numero), largura - m, 72, { align: 'right' });
  fonte(10);
  doc.text(`Emissão: ${data(o.dataEmissao)}`, largura - m, 87, { align: 'right' });
  if (o.previsaoEntrega) doc.text(`Entrega até: ${data(o.previsaoEntrega)}`, largura - m, 101, { align: 'right' });

  fonte(9.5, 'bold');
  doc.text((o.filialRazaoSocial || o.filial).toUpperCase(), m, 92);
  fonte(8.5);
  doc.text(`CNPJ ${formatarCnpj(o.filialCnpj)}${o.filialIe ? ` · IE ${o.filialIe}` : ''}`, m, 104);
  const endereco = o.filialEndereco ? (doc.splitTextToSize(o.filialEndereco, util * 0.6) as string[]).slice(0, 2) : [];
  doc.text(endereco, m, 116);
  doc.text(`Filial pagadora: ${o.filial}${o.filialCidade ? ` · ${o.filialCidade}${o.filialUf ? ' - ' + o.filialUf : ''}` : ''}`, m, 116 + Math.max(1, endereco.length) * 11);

  doc.setDrawColor(...ACAO);
  doc.setLineWidth(1.4);
  doc.line(m, 146, largura - m, 146);

  doc.setFillColor(...(COR_SITUACAO[o.situacao] ?? ACAO));
  doc.rect(m, 156, util, 24, 'F');
  fonte(10, 'bold', [255, 255, 255]);
  doc.text(`SITUAÇÃO:  ${(situacoesOrdem[o.situacao]?.rotulo ?? o.situacao).toUpperCase()}`, m + 12, 172);
  doc.text(`Valor total  ${formatarMoeda(o.valorTotal)}`, largura - m - 12, 172, { align: 'right' });

  titulo('DADOS DA ORDEM', 204);
  let y = 220;
  const linha = (celulas: { rotulo: string; valor: string; peso: number }[]) => {
    const total = celulas.reduce((s, c) => s + c.peso, 0);
    let cx = m;
    fonte(8.5);
    const textos = celulas.map(c => (doc.splitTextToSize(c.valor || '—', (util * c.peso) / total - 12) as string[]).slice(0, 2));
    const alturaLinha = 22 + Math.max(...textos.map(t => t.length)) * 10;
    doc.setDrawColor(...BORDA);
    doc.setLineWidth(0.8);
    for (const [n, c] of celulas.entries()) {
      const w = (util * c.peso) / total;
      doc.rect(cx, y, w, alturaLinha);
      fonte(6.5, 'bold', TINTA_2);
      doc.text(c.rotulo.toUpperCase(), cx + 6, y + 11);
      fonte(8.5);
      doc.text(textos[n], cx + 6, y + 24);
      cx += w;
    }
    y += alturaLinha;
  };
  linha([{ rotulo: 'Título', valor: o.titulo, peso: 1 }]);
  linha([
    { rotulo: 'Fornecedor', valor: o.razaoSocialFornecedor || o.fornecedor, peso: 4 },
    { rotulo: 'CNPJ do fornecedor', valor: o.documentoFornecedor ? formatarDocumento(o.documentoFornecedor) : '', peso: 2 },
    { rotulo: 'Pagamento', valor: [o.formaPagamento, o.condicaoPagamento].filter(Boolean).join(' · '), peso: 2.2 },
    { rotulo: 'Prazo de entrega', valor: o.previsaoEntrega ? data(o.previsaoEntrega) : '', peso: 1.6 },
  ]);
  linha([
    { rotulo: 'Solicitado por', valor: o.solicitante ?? '', peso: 2 },
    { rotulo: 'Criado por', valor: o.comprador, peso: 2 },
    { rotulo: 'Departamento', valor: o.departamento, peso: 2 },
    { rotulo: 'Centro de custo', valor: o.centroCusto ?? '', peso: 2 },
    { rotulo: 'Solicitação', valor: numeroSc(o.numeroSolicitacao), peso: 1.6 },
  ]);

  titulo('ITENS', y + 26);
  autoTable(doc, {
    startY: y + 40,
    head: [['#', 'DESCRIÇÃO', 'QTD', 'UN', 'VL. UNIT.', 'TOTAL']],
    body: o.itens.map(i => [
      String(i.sequencia),
      i.marcaModelo ? `${i.descricao}\n${i.marcaModelo}` : i.descricao,
      i.quantidade.toLocaleString('pt-BR'),
      i.unidade,
      formatarMoeda(i.valorUnitario),
      formatarMoeda(i.valorTotal),
    ]),
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5, textColor: TINTA, lineColor: BORDA, lineWidth: { bottom: 0.6 } },
    headStyles: { fillColor: [52, 58, 64], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    columnStyles: { 0: { cellWidth: 26, halign: 'center' }, 2: { halign: 'right', cellWidth: 46 }, 3: { cellWidth: 40 }, 4: { halign: 'right', cellWidth: 84 }, 5: { halign: 'right', cellWidth: 84 } },
    margin: { left: m, right: m, bottom: 70 },
    didParseCell: c => {
      if (c.section === 'head' && [2, 4, 5].includes(c.column.index)) c.cell.styles.halign = 'right';
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 22;
  if (y > altura - 330) {
    doc.addPage();
    y = 60;
  }
  const colTotais = m + util * 0.58;
  fonte(11, 'bold');
  doc.text('APROVAÇÃO', m, y);
  doc.setDrawColor(...BORDA);
  doc.line(m, y + 7, colTotais - 24, y + 7);
  fonte(8.5, 'bold');
  doc.text(
    o.aprovadoPor ? `Aprovado por ${o.aprovadoPor}${o.dataAprovacao ? ` em ${data(o.dataAprovacao, true)}` : ''}.` : 'Sem registro de aprovação.',
    m, y + 26, { maxWidth: colTotais - m - 30 },
  );

  const totais: [string, string][] = [
    ['Subtotal', formatarMoeda(o.valorSubtotal)],
    ['Desconto', formatarMoeda(o.valorDesconto)],
    ['Frete', formatarMoeda(o.valorFrete)],
  ];
  let ty = y;
  for (const [rotulo, valor] of totais) {
    fonte(9.5);
    doc.text(rotulo, colTotais, ty);
    doc.text(valor, largura - m, ty, { align: 'right' });
    ty += 17;
  }
  doc.setDrawColor(...TINTA_2);
  doc.setLineWidth(0.8);
  doc.line(colTotais, ty - 6, largura - m, ty - 6);
  fonte(10, 'bold');
  doc.text('TOTAL', colTotais, ty + 10);
  doc.text(formatarMoeda(o.valorTotal), largura - m, ty + 10, { align: 'right' });

  y = Math.max(y + 40, ty + 36);
  titulo('INSTRUÇÕES E CONDIÇÕES', y);
  const paragrafos = [
    `Faturar para ${(o.filialRazaoSocial || o.filial).toUpperCase()}, CNPJ ${formatarCnpj(o.filialCnpj)}.`,
    `Incluir o número da ordem de compra (${numeroOc(o.numero)}) no campo de observações da nota fiscal. Nota fiscal sem o número da ordem de compra vinculada será recusada.`,
    'Não autorizamos troca, negociação nem endosso dos nossos títulos, e não efetuamos pagamentos a terceiros nem a factorings.',
    ...(o.observacao ? [`Observação: ${o.observacao}`] : []),
  ];
  fonte(8.5);
  const linhas = paragrafos.map(p => doc.splitTextToSize(p, util - 24) as string[]);
  const alturaCaixa = linhas.reduce((s, l) => s + l.length * 11 + 8, 14);
  doc.setDrawColor(...BORDA);
  doc.rect(m, y + 16, util, alturaCaixa);
  let py = y + 32;
  for (const l of linhas) {
    doc.text(l, m + 12, py);
    py += l.length * 11 + 8;
  }

  const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const emissao = new Date(o.dataEmissao);
  const assinaturaY = Math.max(y + 16 + alturaCaixa + 90, altura - 120);
  fonte(10);
  doc.text(`${o.filialCidade ? o.filialCidade + ', ' : ''}${emissao.getDate()} de ${meses[emissao.getMonth()]} de ${emissao.getFullYear()}.`, largura - m, assinaturaY - 50, { align: 'right' });
  doc.setDrawColor(...TINTA_2);
  doc.setLineWidth(0.6);
  const inicioAssinatura = largura - m - util * 0.46;
  doc.line(inicioAssinatura, assinaturaY, largura - m, assinaturaY);
  const centro = (inicioAssinatura + largura - m) / 2;
  fonte(9.5, 'bold');
  doc.text(o.aprovadoPor ?? o.comprador, centro, assinaturaY + 14, { align: 'center' });
  fonte(7.5, 'bold', TINTA_2);
  doc.text('Autorizante', centro, assinaturaY + 26, { align: 'center' });

  const paginas = doc.getNumberOfPages();
  for (let n = 1; n <= paginas; n++) {
    doc.setPage(n);
    doc.setDrawColor(...BORDA);
    doc.setLineWidth(0.6);
    doc.line(m, altura - 32, largura - m, altura - 32);
    fonte(7, 'bold', TINTA_2);
    doc.text(`${numeroOc(o.numero)} · Solicitado por ${o.solicitante ?? '—'} · Criado por ${o.comprador}`, m, altura - 20);
    doc.text(`Emitido pelo Omniflow em ${new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', '')}${paginas > 1 ? ` · Página ${n} de ${paginas}` : ''}`, largura - m, altura - 20, { align: 'right' });
  }
  doc.save(`ordem-de-compra-${numeroOc(o.numero)}.pdf`);
}
