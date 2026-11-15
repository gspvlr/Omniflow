import { formatarCnpj, formatarDocumento, formatarMoeda, formatarTelefone } from '../../shared/formatos';
import { numeroOc, numeroSc, situacoesOrdem } from '../../shared/situacoes';
import { OrdemCompleta } from './ordens.service';

function esc(valor: unknown): string {
  return String(valor ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function data(iso: string | null, comHora = false): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  return comHora ? d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : d.toLocaleDateString('pt-BR');
}

export function imprimirOrdem(o: OrdemCompleta): void {
  const itens = o.itens.map(i => `
    <tr>
      <td>${i.sequencia}</td>
      <td><b>${esc(i.descricao)}</b>${i.marcaModelo ? `<br><small>${esc(i.marcaModelo)}</small>` : ''}</td>
      <td class="d">${i.quantidade}</td>
      <td>${esc(i.unidade)}</td>
      <td class="d">${formatarMoeda(i.valorUnitario)}</td>
      <td class="d">${formatarMoeda(i.valorTotal)}</td>
    </tr>`).join('');

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${numeroOc(o.numero)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font: 12px/1.45 Inter, Arial, sans-serif; color: #2A2F33; }
    h1 { margin: 0; font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .topo { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 10px; border-bottom: 2px solid #2A2F33; }
    .marca { font-weight: 700; font-size: 16px; }
    .sub { color: #5D666E; }
    .situacao { display: inline-block; margin-top: 4px; padding: 1px 8px; border: 1px solid #5D666E; border-radius: 999px; font-size: 11px; }
    .grade { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; margin: 14px 0; }
    .caixa { padding: 10px 12px; border: 1px solid rgba(42, 47, 51, .09); border-radius: 6px; }
    .rot { font-size: 10px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: #5D666E; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th { padding: 6px 8px; border-bottom: 1px solid #2A2F33; font-size: 10px; text-transform: uppercase; letter-spacing: .06em; text-align: left; }
    td { padding: 7px 8px; border-bottom: 1px solid rgba(42, 47, 51, .09); vertical-align: top; }
    .d { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    small { color: #5D666E; }
    .totais { display: flex; justify-content: flex-end; gap: 28px; margin-top: 10px; }
    .totais div { text-align: right; }
    .total { font-size: 16px; font-weight: 700; }
    .obs { margin-top: 12px; }
    .assin { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 48px; }
    .assin div { padding-top: 6px; border-top: 1px solid #2A2F33; text-align: center; color: #5D666E; }
    .rodape { margin-top: 18px; font-size: 10px; color: #5D666E; }
  </style></head><body>
  <div class="topo">
    <div>
      <div class="marca">Omniflow</div>
      <div><b>${esc(o.filialRazaoSocial || o.filial)}</b></div>
      <div class="sub">CNPJ ${formatarCnpj(o.filialCnpj)}${o.filialEndereco ? ' · ' + esc(o.filialEndereco) : ''}</div>
    </div>
    <div style="text-align:right">
      <div class="rot">Ordem de compra</div>
      <h1>${numeroOc(o.numero)}</h1>
      <div class="sub">Emitida em ${data(o.dataEmissao)}</div>
      <span class="situacao">${esc(situacoesOrdem[o.situacao]?.rotulo ?? o.situacao)}</span>
    </div>
  </div>
  <div class="grade">
    <div class="caixa">
      <div class="rot">Fornecedor</div>
      <b>${esc(o.razaoSocialFornecedor || o.fornecedor)}</b><br>
      ${o.documentoFornecedor ? `CNPJ/CPF ${formatarDocumento(o.documentoFornecedor)}<br>` : ''}
      ${o.contatoFornecedor ? `Contato: ${esc(o.contatoFornecedor)}<br>` : ''}
      ${o.emailFornecedor ? esc(o.emailFornecedor) : ''}${o.telefoneFornecedor ? ' · ' + formatarTelefone(o.telefoneFornecedor) : ''}
    </div>
    <div class="caixa">
      <div class="rot">Condições</div>
      Pagamento: <b>${esc(o.condicaoPagamento || '—')}</b>${o.formaPagamento ? ' · ' + esc(o.formaPagamento) : ''}<br>
      Previsão de entrega: <b>${data(o.previsaoEntrega)}</b><br>
      Solicitação ${numeroSc(o.numeroSolicitacao)} · ${esc(o.departamento)}<br>
      Comprador: ${esc(o.comprador)}${o.aprovadoPor ? ` · Aprovado por ${esc(o.aprovadoPor)} em ${data(o.dataAprovacao, true)}` : ''}
    </div>
  </div>
  <table>
    <thead><tr><th>#</th><th>Descrição</th><th class="d">Qtd</th><th>Un</th><th class="d">Valor unit.</th><th class="d">Total</th></tr></thead>
    <tbody>${itens}</tbody>
  </table>
  <div class="totais">
    <div><div class="rot">Subtotal</div>${formatarMoeda(o.valorSubtotal)}</div>
    ${o.valorFrete ? `<div><div class="rot">Frete</div>${formatarMoeda(o.valorFrete)}</div>` : ''}
    ${o.valorDesconto ? `<div><div class="rot">Desconto</div>− ${formatarMoeda(o.valorDesconto)}</div>` : ''}
    <div><div class="rot">Total da ordem</div><span class="total">${formatarMoeda(o.valorTotal)}</span></div>
  </div>
  ${o.observacao ? `<div class="obs caixa"><div class="rot">Observação</div>${esc(o.observacao)}</div>` : ''}
  <div class="assin"><div>Comprador</div><div>Fornecedor</div></div>
  <div class="rodape">Impresso em ${new Date().toLocaleString('pt-BR')} · ${esc(o.titulo)}</div>
  </body></html>`;

  const quadro = document.createElement('iframe');
  quadro.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(quadro);
  const doc = quadro.contentDocument!;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    quadro.contentWindow!.focus();
    quadro.contentWindow!.print();
    setTimeout(() => quadro.remove(), 1000);
  }, 150);
}
