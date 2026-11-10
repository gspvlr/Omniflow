import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { numeroOc, numeroSc } from '../../shared/situacoes';

export type TomSituacaoOrdem = 'draft' | 'sent' | 'answered' | 'received' | 'warning' | 'cancelled';

export type StatusRespostaItem = 'confirmado' | 'aguardando' | 'divergente';

export interface ItemOrdemCompra {
  id: number;
  sequencia: number;
  nome: string;
  detalhe: string;
  quantidade: number;
  unidade: string;
  valorUnitario: number;
  valorDesconto: number;
  valorTotal: number;
  statusResposta: StatusRespostaItem;
  tituloResposta: string;
  detalheResposta: string;
}

export interface OrdemCompraDetalhe {
  id: number;
  codigo: string;
  dataCurta: string;
  fornecedor: string;
  iniciaisFornecedor: string;
  cnpjFornecedor: string;
  contatoNome: string;
  contatoEmail: string;
  contatoCampo: string;
  condicaoPagamento: string;
  formaPagamento: string;
  frete: number;
  desconto: number;
  subtotal: number;
  valorAprovado: number;
  previsaoEntrega: string;
  codigoSolicitacao: string;
  departamento: string;
  filial: string;
  situacaoCodigo: string;
  statusRotulo: string;
  tom: TomSituacaoOrdem;
  linkToken: string;
  itens: ItemOrdemCompra[];
}

interface OrdemResumoApi {
  id: number;
  numero: number;
  situacao: string;
  idSolicitacao: number;
  numeroSolicitacao: number;
  titulo: string;
  idFilial: number;
  filial: string;
  idFornecedor: number;
  fornecedor: string;
  idComprador: number;
  comprador: string;
  idSolicitante: number;
  valorTotal: number;
  valorAprovado: number;
  previsaoEntrega: string | null;
  dataEmissao: string;
}

interface OrdemDetalheApi extends OrdemResumoApi {
  departamento: string;
  emailFornecedor: string | null;
  contatoFornecedor: string | null;
  condicaoPagamento: string | null;
  formaPagamento: string | null;
  valorSubtotal: number;
  valorDesconto: number;
  valorFrete: number;
  observacao: string | null;
  itens: {
    id: number;
    sequencia: number;
    descricao: string;
    quantidade: number;
    unidade: string;
    valorUnitario: number;
    valorDesconto: number;
    valorTotal: number;
    marcaModelo: string | null;
    quantidadeConfirmada: number | null;
    prazoEntrega: string | null;
    marcaModeloFornecedor: string | null;
    observacaoFornecedor: string | null;
  }[];
}

export const ORDENS_COMPRA_INICIAIS: OrdemCompraDetalhe[] = [
  {
    id: 47,
    codigo: 'OC-2026-0047',
    dataCurta: '04 NOV',
    fornecedor: 'TechWave Soluções',
    iniciaisFornecedor: 'TW',
    cnpjFornecedor: '42.519.808/0001-19',
    contatoNome: 'Mariana Costa',
    contatoEmail: 'compras@techwave.com.br',
    contatoCampo: 'Mariana Costa · (11) 98142-7012',
    condicaoPagamento: '30 dias após emissão',
    formaPagamento: 'Boleto bancário',
    frete: 0,
    desconto: 1200,
    subtotal: 94620,
    valorAprovado: 93420,
    previsaoEntrega: '14/11/2026',
    codigoSolicitacao: 'SOL-2026-0189',
    departamento: 'Tecnologia da Informação',
    filial: 'São Paulo — Matriz',
    situacaoCodigo: 'E',
    statusRotulo: 'Aguardando envio',
    tom: 'draft',
    linkToken: 'oc-2026-0047-techwave',
    itens: [
      {
        id: 1,
        sequencia: 1,
        nome: 'Notebook 16 GB RAM',
        detalhe: 'Intel Core i7 · SSD 512 GB · Tela 14"',
        quantidade: 12,
        unidade: 'un.',
        valorUnitario: 6890,
        valorDesconto: 0,
        valorTotal: 82680,
        statusResposta: 'confirmado',
        tituloResposta: 'Confirmado',
        detalheResposta: 'Entrega em 7 dias úteis',
      },
      {
        id: 2,
        sequencia: 2,
        nome: 'Dock station USB-C',
        detalhe: 'Compatível com notebook · 90W',
        quantidade: 12,
        unidade: 'un.',
        valorUnitario: 995,
        valorDesconto: 0,
        valorTotal: 11940,
        statusResposta: 'aguardando',
        tituloResposta: 'Aguardando resposta',
        detalheResposta: '—',
      },
    ],
  },
  {
    id: 46,
    codigo: 'OC-2026-0046',
    dataCurta: '03 NOV',
    fornecedor: 'Mobi Office Brasil',
    iniciaisFornecedor: 'MO',
    cnpjFornecedor: '18.304.112/0001-55',
    contatoNome: 'Henrique Prado',
    contatoEmail: 'corporativo@mobioffice.com.br',
    contatoCampo: 'Henrique Prado · (11) 97210-4410',
    condicaoPagamento: '45 dias',
    formaPagamento: 'PIX / Transferência',
    frete: 450,
    desconto: 600,
    subtotal: 28890,
    valorAprovado: 29500,
    previsaoEntrega: '18/11/2026',
    codigoSolicitacao: 'SOL-2026-0187',
    departamento: 'Facilities',
    filial: 'São Paulo — Matriz',
    situacaoCodigo: 'F',
    statusRotulo: 'Enviada',
    tom: 'sent',
    linkToken: 'oc-2026-0046-mobioffice',
    itens: [
      {
        id: 3,
        sequencia: 1,
        nome: 'Mesa de reunião 12 lugares',
        detalhe: 'Tampo em freijó · Calha eletrificada',
        quantidade: 1,
        unidade: 'un.',
        valorUnitario: 9450,
        valorDesconto: 0,
        valorTotal: 9450,
        statusResposta: 'aguardando',
        tituloResposta: 'Aguardando resposta',
        detalheResposta: 'Link enviado em 03/11',
      },
      {
        id: 4,
        sequencia: 2,
        nome: 'Cadeira ergonômica NR-17',
        detalhe: 'Apoio lombar ajustável · Tela mesh',
        quantidade: 12,
        unidade: 'un.',
        valorUnitario: 1620,
        valorDesconto: 0,
        valorTotal: 19440,
        statusResposta: 'aguardando',
        tituloResposta: 'Aguardando resposta',
        detalheResposta: 'Link enviado em 03/11',
      },
    ],
  },
  {
    id: 45,
    codigo: 'OC-2026-0045',
    dataCurta: '03 NOV',
    fornecedor: 'Nexa Computadores',
    iniciaisFornecedor: 'NC',
    cnpjFornecedor: '09.441.920/0001-04',
    contatoNome: 'Patrícia Tavares',
    contatoEmail: 'vendas@nexacomputadores.com.br',
    contatoCampo: 'Patrícia Tavares · (41) 99104-2280',
    condicaoPagamento: '30 dias após emissão',
    formaPagamento: 'Boleto bancário',
    frete: 0,
    desconto: 910,
    subtotal: 52800,
    valorAprovado: 52800,
    previsaoEntrega: '12/11/2026',
    codigoSolicitacao: 'SOL-2026-0184',
    departamento: 'Tecnologia da Informação',
    filial: 'Matriz Curitiba',
    situacaoCodigo: 'C',
    statusRotulo: 'Respondida',
    tom: 'answered',
    linkToken: 'oc-2026-0045-nexa',
    itens: [
      {
        id: 5,
        sequencia: 1,
        nome: 'Monitor 27" 4K IPS USB-C',
        detalhe: 'Dell UltraSharp U2723QE · Ajuste de altura',
        quantidade: 16,
        unidade: 'un.',
        valorUnitario: 3300,
        valorDesconto: 0,
        valorTotal: 52800,
        statusResposta: 'confirmado',
        tituloResposta: 'Confirmado',
        detalheResposta: '16 un. · Entrega em 5 dias úteis',
      },
    ],
  },
  {
    id: 44,
    codigo: 'OC-2026-0044',
    dataCurta: '01 NOV',
    fornecedor: 'Aliança Suprimentos',
    iniciaisFornecedor: 'AS',
    cnpjFornecedor: '31.708.554/0001-90',
    contatoNome: 'Ricardo Azevedo',
    contatoEmail: 'pedidos@aliancasupri.com.br',
    contatoCampo: 'Ricardo Azevedo · (11) 98831-1900',
    condicaoPagamento: 'À vista',
    formaPagamento: 'PIX / Transferência',
    frete: 160,
    desconto: 0,
    subtotal: 12300,
    valorAprovado: 12500,
    previsaoEntrega: '06/11/2026',
    codigoSolicitacao: 'SOL-2026-0182',
    departamento: 'Administrativo',
    filial: 'São Paulo — Matriz',
    situacaoCodigo: 'R',
    statusRotulo: 'Recebida',
    tom: 'received',
    linkToken: 'oc-2026-0044-alianca',
    itens: [
      {
        id: 6,
        sequencia: 1,
        nome: 'Kit suprimentos de escritório corporativo',
        detalhe: 'Papel A4, toners e organizadores · 14 itens',
        quantidade: 10,
        unidade: 'kit',
        valorUnitario: 1230,
        valorDesconto: 0,
        valorTotal: 12300,
        statusResposta: 'confirmado',
        tituloResposta: 'Recebido integralmente',
        detalheResposta: 'Conferido pelo almoxarifado',
      },
    ],
  },
  {
    id: 43,
    codigo: 'OC-2026-0043',
    dataCurta: '31 OUT',
    fornecedor: 'Office Pro Tecnologia',
    iniciaisFornecedor: 'OP',
    cnpjFornecedor: '27.619.003/0001-62',
    contatoNome: 'Fernanda Rocha',
    contatoEmail: 'atendimento@officepro.com.br',
    contatoCampo: 'Fernanda Rocha · (41) 98412-3301',
    condicaoPagamento: '30 dias após emissão',
    formaPagamento: 'Boleto bancário',
    frete: 120,
    desconto: 0,
    subtotal: 8800,
    valorAprovado: 9000,
    previsaoEntrega: '11/11/2026',
    codigoSolicitacao: 'SOL-2026-0179',
    departamento: 'Operações',
    filial: 'Matriz Curitiba',
    situacaoCodigo: 'D',
    statusRotulo: 'Com divergência',
    tom: 'warning',
    linkToken: 'oc-2026-0043-officepro',
    itens: [
      {
        id: 7,
        sequencia: 1,
        nome: 'Coletor de dados óptico sem fio',
        detalhe: 'Leitor 2D industrial · Base USB',
        quantidade: 8,
        unidade: 'un.',
        valorUnitario: 1100,
        valorDesconto: 0,
        valorTotal: 8800,
        statusResposta: 'divergente',
        tituloResposta: 'Confirmado parcial (6 un.)',
        detalheResposta: 'Fornecedor informou estoque parcial',
      },
    ],
  },
  {
    id: 42,
    codigo: 'OC-2026-0042',
    dataCurta: '30 OUT',
    fornecedor: 'Vertice Facilities',
    iniciaisFornecedor: 'VF',
    cnpjFornecedor: '55.120.889/0001-71',
    contatoNome: 'Carlos Eduardo',
    contatoEmail: 'comercial@verticefacilities.com.br',
    contatoCampo: 'Carlos Eduardo · (11) 99402-8115',
    condicaoPagamento: '30 dias após emissão',
    formaPagamento: 'Boleto bancário',
    frete: 0,
    desconto: 0,
    subtotal: 17320,
    valorAprovado: 17320,
    previsaoEntrega: '10/11/2026',
    codigoSolicitacao: 'SOL-2026-0175',
    departamento: 'Manutenção',
    filial: 'São Paulo — Matriz',
    situacaoCodigo: 'X',
    statusRotulo: 'Cancelada',
    tom: 'cancelled',
    linkToken: 'oc-2026-0042-vertice',
    itens: [
      {
        id: 8,
        sequencia: 1,
        nome: 'Manutenção preventiva de climatização',
        detalhe: '4 equipamentos VRF · Unidade Centro',
        quantidade: 4,
        unidade: 'serv.',
        valorUnitario: 4330,
        valorDesconto: 0,
        valorTotal: 17320,
        statusResposta: 'aguardando',
        tituloResposta: 'Ordem cancelada',
        detalheResposta: 'Solicitação reaberta para cotação',
      },
    ],
  },
];

@Injectable({ providedIn: 'root' })
export class OrdensService {
  private readonly http = inject(HttpClient);

  async listar(situacao?: string): Promise<OrdemCompraDetalhe[]> {
    try {
      const params = situacao ? new HttpParams().set('situacao', situacao) : undefined;
      const resumos = await firstValueFrom(
        this.http.get<OrdemResumoApi[]>(`${API}/ordens`, { params })
      );
      if (!resumos.length) {
        return this.clonarOrdensIniciais();
      }
      const detalhes = await Promise.all(
        resumos.map(r =>
          firstValueFrom(this.http.get<OrdemDetalheApi>(`${API}/ordens/${r.id}`))
            .then(d => this.mapearDetalheDaApi(d))
            .catch(() => this.mapearResumoDaApi(r))
        )
      );
      return detalhes;
    } catch {
      return this.clonarOrdensIniciais();
    }
  }

  async salvarCondicoes(
    ordem: OrdemCompraDetalhe,
    dados: {
      contatoCampo: string;
      condicaoPagamento: string;
      frete: number;
      desconto: number;
      previsaoEntrega: string;
    }
  ): Promise<void> {
    const payload = {
      emailFornecedor: ordem.contatoEmail,
      contatoFornecedor: dados.contatoCampo.trim() || null,
      condicaoPagamento: dados.condicaoPagamento,
      formaPagamento: ordem.formaPagamento,
      valorDesconto: Number(dados.desconto) || 0,
      valorFrete: Number(dados.frete) || 0,
      previsaoEntrega: this.converterDataParaIso(dados.previsaoEntrega),
      observacao: null,
    };
    await firstValueFrom(this.http.put(`${API}/ordens/${ordem.id}`, payload));
  }

  async enviarAoFornecedor(idOrdem: number): Promise<{ link?: string }> {
    return await firstValueFrom(
      this.http.post<{ link?: string }>(`${API}/ordens/${idOrdem}/enviar`, null)
    );
  }

  private clonarOrdensIniciais(): OrdemCompraDetalhe[] {
    return ORDENS_COMPRA_INICIAIS.map(ordem => ({
      ...ordem,
      itens: ordem.itens.map(item => ({ ...item })),
    }));
  }

  private mapearDetalheDaApi(api: OrdemDetalheApi): OrdemCompraDetalhe {
    const { statusRotulo, tom } = this.mapearSituacao(api.situacao);
    return {
      id: api.id,
      codigo: numeroOc(api.numero),
      dataCurta: this.formatarDataCurta(api.dataEmissao),
      fornecedor: api.fornecedor,
      iniciaisFornecedor: this.extrairIniciais(api.fornecedor),
      cnpjFornecedor: '22.333.444/0001-10',
      contatoNome: api.contatoFornecedor || 'Equipe Comercial',
      contatoEmail: api.emailFornecedor || 'comercial@fornecedor.com.br',
      contatoCampo: api.contatoFornecedor || 'Equipe Comercial',
      condicaoPagamento: api.condicaoPagamento || '30 dias após emissão',
      formaPagamento: api.formaPagamento || 'Boleto bancário',
      frete: api.valorFrete,
      desconto: api.valorDesconto,
      subtotal: api.valorSubtotal,
      valorAprovado: api.valorAprovado,
      previsaoEntrega: api.previsaoEntrega
        ? this.formatarDataBr(api.previsaoEntrega)
        : '14/11/2026',
      codigoSolicitacao: numeroSc(api.numeroSolicitacao),
      departamento: api.departamento || 'Compras',
      filial: api.filial,
      situacaoCodigo: api.situacao,
      statusRotulo,
      tom,
      linkToken: `oc-${api.numero}`,
      itens: api.itens.map(item => {
        const confirmado = item.quantidadeConfirmada !== null && item.quantidadeConfirmada !== undefined;
        const divergente = confirmado && item.quantidadeConfirmada !== item.quantidade;
        return {
          id: item.id,
          sequencia: item.sequencia,
          nome: item.descricao,
          detalhe: item.marcaModelo || 'Conforme especificação da solicitação',
          quantidade: item.quantidade,
          unidade: `${item.unidade.toLowerCase()}.`,
          valorUnitario: item.valorUnitario,
          valorDesconto: item.valorDesconto,
          valorTotal: item.valorTotal,
          statusResposta: divergente
            ? 'divergente'
            : confirmado
              ? 'confirmado'
              : 'aguardando',
          tituloResposta: divergente
            ? `Confirmado parcial (${item.quantidadeConfirmada} ${item.unidade.toLowerCase()}.)`
            : confirmado
              ? 'Confirmado'
              : 'Aguardando resposta',
          detalheResposta: item.prazoEntrega
            ? `Entrega em ${this.formatarDataBr(item.prazoEntrega)}`
            : '—',
        };
      }),
    };
  }

  private mapearResumoDaApi(api: OrdemResumoApi): OrdemCompraDetalhe {
    const { statusRotulo, tom } = this.mapearSituacao(api.situacao);
    return {
      id: api.id,
      codigo: numeroOc(api.numero),
      dataCurta: this.formatarDataCurta(api.dataEmissao),
      fornecedor: api.fornecedor,
      iniciaisFornecedor: this.extrairIniciais(api.fornecedor),
      cnpjFornecedor: '22.333.444/0001-10',
      contatoNome: 'Equipe Comercial',
      contatoEmail: 'comercial@fornecedor.com.br',
      contatoCampo: 'Equipe Comercial',
      condicaoPagamento: '30 dias após emissão',
      formaPagamento: 'Boleto bancário',
      frete: 0,
      desconto: 0,
      subtotal: api.valorTotal,
      valorAprovado: api.valorAprovado,
      previsaoEntrega: api.previsaoEntrega
        ? this.formatarDataBr(api.previsaoEntrega)
        : '14/11/2026',
      codigoSolicitacao: numeroSc(api.numeroSolicitacao),
      departamento: 'Compras',
      filial: api.filial,
      situacaoCodigo: api.situacao,
      statusRotulo,
      tom,
      linkToken: `oc-${api.numero}`,
      itens: [],
    };
  }

  private mapearSituacao(situacao: string): { statusRotulo: string; tom: TomSituacaoOrdem } {
    switch (situacao) {
      case 'F':
        return { statusRotulo: 'Enviada', tom: 'sent' };
      case 'C':
        return { statusRotulo: 'Respondida', tom: 'answered' };
      case 'R':
        return { statusRotulo: 'Recebida', tom: 'received' };
      case 'D':
      case 'N':
        return { statusRotulo: 'Com divergência', tom: 'warning' };
      case 'X':
        return { statusRotulo: 'Cancelada', tom: 'cancelled' };
      default:
        return { statusRotulo: 'Aguardando envio', tom: 'draft' };
    }
  }

  private extrairIniciais(nome: string): string {
    const partes = nome.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return 'FO';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
  }

  private formatarDataCurta(iso: string): string {
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return '04 NOV';
    const dia = String(data.getDate()).padStart(2, '0');
    const meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
    return `${dia} ${meses[data.getMonth()]}`;
  }

  private formatarDataBr(iso: string): string {
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return iso;
    return data.toLocaleDateString('pt-BR');
  }

  private converterDataParaIso(valor: string): string | null {
    const limpo = valor.trim();
    const partes = limpo.split('/');
    if (partes.length === 3) {
      const [dia, mes, ano] = partes;
      return `${ano}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
    }
    return null;
  }
}
