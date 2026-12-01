import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AvisosService } from '../../core/avisos';
import { Cotacao, Solicitacao } from '../../core/modelos';
import { CampoData } from '../../shared/campo-data';
import { Carregando } from '../../shared/carregando';
import { Dialogo } from '../../shared/dialogo';
import { formatarMoeda, lerDecimal } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { numeroSc } from '../../shared/situacoes';
import { CotacaoService } from './cotacao.service';

interface LinhaProposta {
  idSolicitacaoItem: number;
  descricao: string;
  pedido: number;
  unidade: string;
  disponivel: boolean;
  quantidade: string;
  valorUnitario: string;
  valorDesconto: string;
  marcaModelo: string;
}

interface FormProposta {
  idCotacao: number | null;
  idFornecedor: number;
  condicaoPagamento: string;
  formaPagamento: string;
  prazoEntregaDias: string;
  validade: string;
  valorFrete: string;
  valorDesconto: string;
  observacao: string;
  linhas: LinhaProposta[];
}

@Component({
  selector: 'of-cotar-solicitacao',
  imports: [Dialogo, Icone, Carregando, DatePipe, FormsModule, CampoData],
  templateUrl: './cotar-solicitacao.html',
  styleUrl: './cotar-solicitacao.css',
})
export class CotarSolicitacao {
  private readonly servico = inject(CotacaoService);
  private readonly avisos = inject(AvisosService);

  readonly solicitacaoId = input<number>(0);
  readonly fechado = output<void>();
  readonly alterada = output<void>();

  protected readonly formatarMoeda = formatarMoeda;
  protected readonly solicitacao = signal<Solicitacao | null>(null);
  protected readonly propostas = signal<Cotacao[]>([]);
  protected readonly fornecedores = signal<{ id: number; nome: string }[]>([]);
  protected readonly carregando = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly form = signal<FormProposta | null>(null);
  protected readonly erroForm = signal<string | null>(null);
  protected readonly devolvendo = signal(false);
  protected readonly motivo = signal('');

  protected readonly aberto = computed(() => this.solicitacaoId() > 0);
  protected readonly codigo = computed(() => (this.solicitacao() ? numeroSc(this.solicitacao()!.numero) : ''));
  protected readonly fornecedoresLivres = computed(() => {
    const usados = new Set(this.propostas().filter(p => p.id !== this.form()?.idCotacao).map(p => p.idFornecedor));
    return this.fornecedores().filter(f => !usados.has(f.id));
  });
  protected readonly totalForm = computed(() => {
    const f = this.form();
    if (!f) return 0;
    const itens = f.linhas.filter(l => l.disponivel)
      .reduce((soma, l) => soma + (lerDecimal(l.quantidade) ?? 0) * (lerDecimal(l.valorUnitario) ?? 0) - (lerDecimal(l.valorDesconto) ?? 0), 0);
    return Math.max(0, itens + (lerDecimal(f.valorFrete) ?? 0) - (lerDecimal(f.valorDesconto) ?? 0));
  });

  constructor() {
    effect(() => {
      const id = this.solicitacaoId();
      untracked(() => {
        this.form.set(null);
        if (id > 0) this.carregar(id);
        else this.solicitacao.set(null);
      });
    });
  }

  private async carregar(id: number): Promise<void> {
    this.carregando.set(true);
    try {
      const [solicitacao, propostas, fornecedores] = await Promise.all([
        this.servico.obterSolicitacao(id), this.servico.propostas(id), this.fornecedores().length ? Promise.resolve(this.fornecedores()) : this.servico.fornecedores(),
      ]);
      if (this.solicitacaoId() !== id) return;
      this.solicitacao.set(solicitacao);
      this.propostas.set(propostas);
      this.fornecedores.set(fornecedores);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected totalItem(l: LinhaProposta): number {
    return l.disponivel ? Math.max(0, (lerDecimal(l.quantidade) ?? 0) * (lerDecimal(l.valorUnitario) ?? 0) - (lerDecimal(l.valorDesconto) ?? 0)) : 0;
  }

  protected novaProposta(): void {
    const s = this.solicitacao();
    if (!s) return;
    this.erroForm.set(null);
    this.form.set({
      idCotacao: null, idFornecedor: this.fornecedoresLivres()[0]?.id ?? 0,
      condicaoPagamento: '', formaPagamento: '', prazoEntregaDias: '', validade: '', valorFrete: '', valorDesconto: '', observacao: '',
      linhas: s.itens.map(i => ({
        idSolicitacaoItem: i.id!, descricao: i.descricao, pedido: i.quantidade, unidade: i.unidade,
        disponivel: true, quantidade: String(i.quantidade).replace('.', ','), valorUnitario: '', valorDesconto: '', marcaModelo: '',
      })),
    });
  }

  protected editarProposta(p: Cotacao): void {
    const s = this.solicitacao();
    if (!s) return;
    const decimal = (v: number) => (v ? String(v).replace('.', ',') : '');
    this.erroForm.set(null);
    this.form.set({
      idCotacao: p.id, idFornecedor: p.idFornecedor,
      condicaoPagamento: p.condicaoPagamento ?? '', formaPagamento: p.formaPagamento ?? '',
      prazoEntregaDias: p.prazoEntregaDias?.toString() ?? '', validade: p.validade?.slice(0, 10) ?? '',
      valorFrete: decimal(p.valorFrete), valorDesconto: decimal(p.valorDesconto), observacao: p.observacao ?? '',
      linhas: s.itens.map(i => {
        const item = p.itens.find(x => x.idSolicitacaoItem === i.id);
        return {
          idSolicitacaoItem: i.id!, descricao: i.descricao, pedido: i.quantidade, unidade: i.unidade,
          disponivel: item?.disponivel ?? true, quantidade: decimal(item?.quantidade ?? i.quantidade),
          valorUnitario: decimal(item?.valorUnitario ?? 0), valorDesconto: decimal(item?.valorDesconto ?? 0), marcaModelo: item?.marcaModelo ?? '',
        };
      }),
    });
  }

  protected alterar<K extends keyof FormProposta>(campo: K, valor: FormProposta[K]): void {
    this.form.update(f => (f ? { ...f, [campo]: valor } : f));
  }

  protected alterarLinha<K extends keyof LinhaProposta>(indice: number, campo: K, valor: LinhaProposta[K]): void {
    this.form.update(f => (f ? { ...f, linhas: f.linhas.map((l, i) => (i === indice ? { ...l, [campo]: valor } : l)) } : f));
  }

  protected async salvarProposta(): Promise<void> {
    const f = this.form();
    const s = this.solicitacao();
    if (!f || !s || this.ocupado()) return;
    const falta = !f.idFornecedor ? 'Escolha o fornecedor.'
      : !f.linhas.some(l => l.disponivel) ? 'Marque ao menos um item disponível.'
      : f.linhas.some(l => l.disponivel && !((lerDecimal(l.valorUnitario) ?? 0) > 0)) ? 'Informe o valor unitário dos itens disponíveis.'
      : null;
    this.erroForm.set(falta);
    if (falta) return;
    this.ocupado.set(true);
    try {
      await this.servico.salvarProposta(s.id, f.idCotacao, {
        idFornecedor: f.idFornecedor,
        condicaoPagamento: f.condicaoPagamento.trim() || null,
        formaPagamento: f.formaPagamento.trim() || null,
        prazoEntregaDias: f.prazoEntregaDias ? Number(f.prazoEntregaDias) : null,
        validade: f.validade || null,
        valorFrete: lerDecimal(f.valorFrete) ?? 0,
        valorDesconto: lerDecimal(f.valorDesconto) ?? 0,
        observacao: f.observacao.trim() || null,
        itens: f.linhas.map(l => ({
          idSolicitacaoItem: l.idSolicitacaoItem,
          disponivel: l.disponivel,
          quantidade: l.disponivel ? lerDecimal(l.quantidade) ?? 0 : 0,
          valorUnitario: l.disponivel ? lerDecimal(l.valorUnitario) ?? 0 : 0,
          valorDesconto: l.disponivel ? lerDecimal(l.valorDesconto) ?? 0 : 0,
          marcaModelo: l.marcaModelo.trim() || null,
          observacao: null,
        })),
      });
      this.form.set(null);
      this.propostas.set(await this.servico.propostas(s.id));
      this.avisos.sucesso('Proposta salva');
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async excluirProposta(p: Cotacao): Promise<void> {
    const s = this.solicitacao();
    if (!s || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.servico.excluirProposta(p.id);
      this.propostas.set(await this.servico.propostas(s.id));
      this.avisos.sucesso(`Proposta de ${p.fornecedor} excluída`);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async enviar(): Promise<void> {
    const s = this.solicitacao();
    if (!s || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.servico.enviarPropostas(s.id);
      this.avisos.sucesso(`${this.propostas().length} ${this.propostas().length === 1 ? 'proposta enviada' : 'propostas enviadas'} para ${s.solicitante} escolher`);
      this.alterada.emit();
      this.fechado.emit();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async confirmarDevolucao(): Promise<void> {
    const s = this.solicitacao();
    if (!s || this.ocupado() || !this.motivo().trim()) return;
    this.ocupado.set(true);
    try {
      await this.servico.devolver(s.id, this.motivo().trim());
      this.devolvendo.set(false);
      this.motivo.set('');
      this.avisos.sucesso(`${this.codigo()} voltou para a fila`);
      this.alterada.emit();
      this.fechado.emit();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }
}
