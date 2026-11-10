import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { AvisosService } from '../../core/avisos';
import { AprovadorElegivel, Cotacao, CotacaoItem, Solicitacao } from '../../core/modelos';
import { BuscaPessoa, Pessoa } from '../../shared/busca-pessoa';
import { formatarMoeda } from '../../shared/formatos';
import { Icone } from '../../shared/icone';
import { SolicitacoesService } from './solicitacoes.service';

@Component({
  selector: 'of-comparar-propostas',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, BuscaPessoa, Icone],
  templateUrl: './comparar-propostas.html',
  styleUrl: './comparar-propostas.css',
})
export class CompararPropostas implements OnInit {
  private readonly servico = inject(SolicitacoesService);
  private readonly avisos = inject(AvisosService);

  readonly solicitacao = input.required<Solicitacao>();
  readonly concluido = output<void>();

  protected readonly propostas = signal<Cotacao[]>([]);
  protected readonly carregando = signal(true);
  protected readonly escolhida = signal<Cotacao | null>(null);
  protected readonly elegiveis = signal<AprovadorElegivel[]>([]);
  protected readonly carregandoElegiveis = signal(false);
  protected readonly idAprovador = signal<number | null>(null);
  protected readonly pessoas = computed<Pessoa[]>(() => this.elegiveis().map(a => ({ id: a.idUsuario, nome: a.nome, detalhe: `alçada até ${formatarMoeda(a.valorAlcada)}` })));
  protected readonly motivo = signal('');
  protected readonly enviando = signal(false);

  private readonly referencia = computed(() => this.propostas().find(p => p.menorValor)?.valorTotal ?? 0);
  protected readonly temDesconto = computed(() => this.propostas().some(p => p.valorDesconto > 0));
  protected readonly temFrete = computed(() => this.propostas().some(p => p.valorFrete > 0));
  protected readonly exigeMotivo = computed(() => {
    const escolhida = this.escolhida();
    return !!escolhida && escolhida.valorTotal > this.referencia();
  });

  private readonly hoje = new Date().toLocaleDateString('sv-SE');

  async ngOnInit(): Promise<void> {
    try {
      this.propostas.set(await this.servico.propostas(this.solicitacao().id));
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected itemDe(proposta: Cotacao, idSolicitacaoItem: number | undefined): CotacaoItem | undefined {
    return proposta.itens.find(i => i.idSolicitacaoItem === idSolicitacaoItem);
  }

  protected pagamento(proposta: Cotacao): string {
    return [proposta.condicaoPagamento, proposta.formaPagamento].filter(Boolean).join(' · ') || '—';
  }

  protected vencida(proposta: Cotacao): boolean {
    return !!proposta.validade && proposta.validade.slice(0, 10) < this.hoje;
  }

  protected async escolher(proposta: Cotacao): Promise<void> {
    if (this.vencida(proposta)) return;
    this.escolhida.set(proposta);
    this.motivo.set('');
    this.idAprovador.set(null);
    this.carregandoElegiveis.set(true);
    try {
      const elegiveis = await this.servico.aprovadoresElegiveis(this.solicitacao().id, proposta.id);
      this.elegiveis.set(elegiveis);
      this.idAprovador.set(elegiveis[0]?.idUsuario ?? null);
    } catch (erro) {
      this.elegiveis.set([]);
      this.avisos.erro(erro);
    } finally {
      this.carregandoElegiveis.set(false);
    }
  }

  protected async enviar(): Promise<void> {
    const escolhida = this.escolhida();
    const idAprovador = this.idAprovador();
    if (!escolhida || !idAprovador) return;
    if (this.exigeMotivo() && !this.motivo().trim()) {
      this.avisos.info('Informe por que a proposta escolhida não é a de menor valor.');
      return;
    }
    this.enviando.set(true);
    try {
      await this.servico.escolher(this.solicitacao().id, escolhida.id, idAprovador, this.motivo().trim() || null);
      this.avisos.sucesso('Enviada para aprovação');
      this.concluido.emit();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.enviando.set(false);
    }
  }
}
