import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AvisosService } from '../../core/avisos';
import { CampoData } from '../../shared/campo-data';
import { Carregando } from '../../shared/carregando';
import { Dialogo } from '../../shared/dialogo';
import { digitos, formatarCnpj, formatarDecimal, formatarDocumento, formatarMoeda, formatarTelefone, lerDecimal } from '../../shared/formatos';
import { Icone, NomeIcone } from '../../shared/icone';
import { numeroOc, numeroSc } from '../../shared/situacoes';
import { baixarOrdemPdf } from './impressao-ordem';
import { CampoMoeda } from '../../shared/campo-moeda';
import { EventoTempo, LinhaTempo } from '../../shared/linha-tempo';
import { AprovadorElegivel, HistoricoOrdem, OrdemCompleta, OrdensService } from './ordens.service';

const faixas: Record<string, { titulo: string; texto: string; icone: NomeIcone; tom: string }> = {
  E: { titulo: 'Aprovada', texto: 'Aprovação concluída. A ordem ainda não foi enviada ao fornecedor.', icone: 'check', tom: 'sucesso' },
  A: { titulo: 'Em aprovação', texto: 'A revisão subiu o total. O envio ao fornecedor fica bloqueado até a decisão.', icone: 'relogio', tom: 'lavanda' },
  F: { titulo: 'Enviada ao fornecedor', texto: 'Aguardando o fornecedor confirmar itens, quantidades e prazo pelo link.', icone: 'enviar', tom: 'acao' },
  C: { titulo: 'Confirmada', texto: 'O fornecedor confirmou a ordem. Falta registrar o recebimento da entrega.', icone: 'check', tom: 'sucesso' },
  D: { titulo: 'Confirmada com divergência', texto: 'O fornecedor mudou quantidade ou prazo. Confira e aceite para seguir.', icone: 'alerta', tom: 'atencao' },
  N: { titulo: 'Recusada pelo fornecedor', texto: 'O fornecedor não vai atender esta ordem.', icone: 'x', tom: 'erro' },
  R: { titulo: 'Recebida', texto: 'Entrega recebida. Compra concluída.', icone: 'check', tom: 'sucesso' },
  X: { titulo: 'Cancelada', texto: 'Esta ordem foi cancelada.', icone: 'x', tom: 'neutro' },
};

const acoesHistorico: Record<string, string> = {
  CRIACAO: 'OC emitida',
  ALTERACAO: 'Condições alteradas',
  ENVIO_FORNECEDOR: 'Enviada ao fornecedor',
  REENVIO_FORNECEDOR: 'Reenviada ao fornecedor',
  RESPOSTA_FORNECEDOR_C: 'Fornecedor confirmou',
  RESPOSTA_FORNECEDOR_D: 'Fornecedor confirmou com divergência',
  RESPOSTA_FORNECEDOR_N: 'Fornecedor recusou',
  DIVERGENCIA_ACEITA: 'Divergência aceita',
  RECEBIMENTO: 'Entrega recebida',
  CANCELAMENTO: 'OC cancelada',
  REVISAO_ENVIADA: 'Revisão enviada para aprovação',
  REVISAO_APROVADA: 'Revisão aprovada',
  REVISAO_REPROVADA: 'Revisão reprovada',
};

@Component({
  selector: 'of-comprovante-ordem',
  imports: [Dialogo, Icone, Carregando, DatePipe, FormsModule, CampoData, LinhaTempo, CampoMoeda],
  templateUrl: './comprovante-ordem.html',
  styleUrl: './comprovante-ordem.css',
})
export class ComprovanteOrdem {
  private readonly servico = inject(OrdensService);
  private readonly avisos = inject(AvisosService);

  readonly ordemId = input<number>(0);
  readonly fechado = output<void>();
  readonly alterada = output<void>();

  protected readonly formatarMoeda = formatarMoeda;
  protected readonly formatarCnpj = formatarCnpj;
  protected readonly formatarDocumento = formatarDocumento;
  protected readonly formatarTelefone = formatarTelefone;
  protected readonly numeroSc = numeroSc;
  protected readonly numeroOc = numeroOc;

  protected readonly ordem = signal<OrdemCompleta | null>(null);
  protected readonly historico = signal<HistoricoOrdem[]>([]);
  protected readonly eventos = computed<EventoTempo[]>(() =>
    this.historico().map(h => ({ dataHora: h.dataHora, titulo: this.acaoHistorico(h.acao), usuario: h.usuario, detalhe: h.detalhes })));
  protected readonly carregando = signal(false);
  protected readonly ocupado = signal(false);
  protected readonly link = signal<{ url: string; expiraEm: string } | null>(null);
  protected readonly impresso = signal(false);
  protected readonly perguntaEnvio = signal<OrdemCompleta | null>(null);
  protected readonly revisando = signal(false);
  protected readonly edicao = signal({
    emailFornecedor: '', contatoFornecedor: '', condicaoPagamento: '', formaPagamento: '',
    frete: '', desconto: '', previsaoEntrega: '', observacao: '', motivo: '',
  });
  protected readonly aprovadores = signal<AprovadorElegivel[]>([]);
  protected readonly idAprovador = signal<number | null>(null);
  protected readonly tentouSalvar = signal(false);

  protected readonly aberto = computed(() => this.ordemId() > 0);
  protected readonly codigo = computed(() => (this.ordem() ? numeroOc(this.ordem()!.numero) : ''));
  protected readonly faixa = computed(() => faixas[this.ordem()?.situacao ?? 'E'] ?? faixas['E']);
  protected readonly dadosAbertos = signal(false);
  protected readonly historicoAberto = signal(false);
  protected readonly baixando = signal(false);
  protected readonly baixadoEm = signal<Date | null>(null);
  protected readonly formatarDecimal = formatarDecimal;
  protected readonly acao = computed<{ tom: 'erro' | 'atencao'; titulo: string; texto: string; motivo?: string | null; rotuloMotivo?: string; quem?: string | null; rotuloQuem?: string; quando?: string | null } | null>(() => {
    const o = this.ordem();
    if (!o) return null;
    if (o.situacao === 'N') return { tom: 'erro', titulo: 'Ação necessária: o fornecedor recusou', texto: 'Cancele esta OC e libere a solicitação para emitir com outro fornecedor.', motivo: o.respostaFornecedor, rotuloMotivo: 'Motivo informado pelo fornecedor', quem: o.fornecedor, rotuloQuem: 'Recusado por', quando: o.dataResposta };
    if (o.situacao === 'D') return { tom: 'atencao', titulo: 'Ação necessária: confira a divergência', texto: 'O fornecedor mudou quantidade ou prazo de algum item. Confira na tabela e use "Aceitar divergência" para seguir.', quem: o.fornecedor, rotuloQuem: 'Respondido por', quando: o.dataResposta };
    if (o.situacao === 'E' && o.revisaoSituacao === 'R') return { tom: 'erro', titulo: 'Revisão reprovada', texto: 'As condições anteriores foram mantidas. Use "Revisar" para ajustar e mandar de novo.', motivo: o.revisaoJustificativa, rotuloMotivo: 'Motivo informado pelo aprovador', quem: o.revisaoAprovador, rotuloQuem: 'Reprovado por' };
    if (o.situacao === 'A' && o.revisaoMotivo) return { tom: 'atencao', titulo: 'Revisão em aprovação', texto: 'O envio ao fornecedor fica bloqueado até a decisão.', motivo: o.revisaoMotivo, rotuloMotivo: 'Motivo da revisão', quem: o.revisaoAprovador, rotuloQuem: 'Aguardando', quando: o.revisaoDataEnvio };
    return null;
  });
  protected readonly textoFaixa = computed(() => {
    const o = this.ordem();
    if (!o) return '';
    if (this.revisando()) return this.acimaDoAprovado() ? 'O novo total passa do aprovado. Ao enviar, a OC volta para aprovação.' : 'Até o valor aprovado, as alterações salvam direto.';
    if (o.situacao === 'A' && o.revisaoAprovador) return `Aguardando a decisão de ${o.revisaoAprovador}. O envio ao fornecedor fica bloqueado até lá.`;
    const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às') : '');
    if (o.situacao === 'F' && o.dataEnvioFornecedor) return `Enviada ao fornecedor em ${quando(o.dataEnvioFornecedor)}. Aguardando a confirmação pelo link.`;
    if (o.situacao === 'C' && o.dataResposta) return `Confirmada pelo fornecedor em ${quando(o.dataResposta)}. Falta registrar o recebimento.`;
    if (o.situacao === 'R' && o.dataRecebimento) return `Entrega recebida em ${quando(o.dataRecebimento)}${o.recebidoPor ? ' por ' + o.recebidoPor : ''}. Compra concluída.`;
    if (o.situacao === 'X' && o.motivoCancelamento) return `Motivo do cancelamento: ${o.motivoCancelamento}`;
    return this.faixa().texto;
  });
  protected readonly podeEnviar = computed(() => !this.revisando() && ['E', 'F'].includes(this.ordem()?.situacao ?? ''));
  protected readonly mostraResposta = computed(() => (this.ordem()?.itens ?? []).some(i => i.quantidadeConfirmada !== null));
  protected readonly totalEdicao = computed(() => {
    const o = this.ordem();
    if (!o) return 0;
    return o.valorSubtotal - (lerDecimal(this.edicao().desconto) ?? 0) + (lerDecimal(this.edicao().frete) ?? 0);
  });
  protected readonly acimaDoAprovado = computed(() => {
    const o = this.ordem();
    return !!o && this.revisando() && this.totalEdicao() - o.valorAprovado > 0.004;
  });
  protected readonly faltaRevisao = computed(() => {
    if (!this.acimaDoAprovado()) return null;
    if (!this.idAprovador()) return this.aprovadores().length ? 'Escolha quem vai aprovar.' : 'Ninguém tem alçada para este total.';
    return this.edicao().motivo.trim() ? null : 'Escreva o motivo da revisão.';
  });

  constructor() {
    effect(() => {
      const id = this.ordemId();
      untracked(() => {
        this.link.set(null);
        this.impresso.set(false);
        this.revisando.set(false);
        this.dadosAbertos.set(false);
        this.historicoAberto.set(false);
        this.baixadoEm.set(null);
        if (id > 0) this.carregar(id);
        else this.ordem.set(null);
      });
    });

    effect(onCleanup => {
      const o = this.ordem();
      const total = this.totalEdicao();
      if (!o || !this.acimaDoAprovado()) return;
      const espera = setTimeout(() => this.buscarAprovadores(o.id, total), 350);
      onCleanup(() => clearTimeout(espera));
    });
  }

  private async buscarAprovadores(id: number, total: number): Promise<void> {
    try {
      const lista = await this.servico.aprovadores(id, Math.round(total * 100) / 100);
      this.aprovadores.set(lista);
      if (!lista.some(a => a.idUsuario === this.idAprovador())) this.idAprovador.set(lista[0]?.idUsuario ?? null);
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected pagamento(o: OrdemCompleta): string {
    return [o.formaPagamento, o.condicaoPagamento].filter(Boolean).join(' · ') || '—';
  }

  protected contato(o: OrdemCompleta): string {
    return [o.contatoFornecedor, o.emailFornecedor, o.telefoneFornecedor ? formatarTelefone(o.telefoneFornecedor) : null].filter(Boolean).join(' · ') || '—';
  }

  protected acaoHistorico(acao: string): string {
    return acoesHistorico[acao] ?? acao.charAt(0) + acao.slice(1).toLowerCase().replaceAll('_', ' ');
  }

  protected async carregar(id: number): Promise<void> {
    this.carregando.set(!this.ordem() || this.ordem()!.id !== id);
    try {
      const [ordem, historico] = await Promise.all([this.servico.obter(id), this.servico.historico(id)]);
      if (this.ordemId() !== id) return;
      this.ordem.set(ordem);
      this.historico.set(historico);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.carregando.set(false);
    }
  }

  protected aoFechar(): void {
    const o = this.ordem();
    if (o && o.situacao === 'E' && this.impresso()) this.perguntaEnvio.set(o);
    this.fechado.emit();
  }

  protected async baixarPdf(): Promise<void> {
    const o = this.ordem();
    if (!o || this.baixando()) return;
    this.baixando.set(true);
    try {
      await baixarOrdemPdf(o);
      this.impresso.set(true);
      this.baixadoEm.set(new Date());
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.baixando.set(false);
    }
  }

  protected async enviarEmail(): Promise<void> {
    const o = this.ordem();
    if (!o || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const envio = await this.servico.enviar(o.id, 'email');
      this.link.set({ url: envio.link, expiraEm: envio.expiraEm });
      if (envio.emailEnviado) this.avisos.sucesso(`OC enviada para ${envio.email}`);
      else this.avisos.info('O e-mail não saiu. Copie o link do fornecedor e envie por outro meio.');
      await this.depoisDeAlterar(o.id);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async enviarWhatsApp(): Promise<void> {
    const o = this.ordem();
    if (!o || this.ocupado() || !o.telefoneFornecedor) return;
    const janela = window.open('about:blank', '_blank');
    if (janela) janela.opener = null;
    this.ocupado.set(true);
    try {
      const envio = await this.servico.enviar(o.id, 'whatsapp');
      this.link.set({ url: envio.link, expiraEm: envio.expiraEm });
      const numero = digitos(o.telefoneFornecedor);
      const destino = numero.length <= 11 ? `55${numero}` : numero;
      const texto = `Olá${o.contatoFornecedor ? ', ' + o.contatoFornecedor : ''}. Segue a ordem de compra ${numeroOc(o.numero)} da ${o.filial} no valor de ${formatarMoeda(o.valorTotal)}. Confira os itens e confirme pelo link: ${envio.link}`;
      const url = `https://wa.me/${destino}?text=${encodeURIComponent(texto)}`;
      if (janela) janela.location.href = url;
      else window.open(url, '_blank', 'noopener');
      this.avisos.sucesso('Envio pelo WhatsApp registrado');
      await this.depoisDeAlterar(o.id);
    } catch (erro) {
      janela?.close();
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async confirmarEnvioManual(): Promise<void> {
    const o = this.perguntaEnvio();
    if (!o || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.servico.enviar(o.id, 'manual');
      this.avisos.sucesso(`${numeroOc(o.numero)} marcada como enviada`);
      this.perguntaEnvio.set(null);
      this.alterada.emit();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async avancar(acao: 'receber' | 'aceitar'): Promise<void> {
    const o = this.ordem();
    if (!o || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      if (acao === 'receber') await this.servico.receber(o.id);
      else await this.servico.aceitarDivergencia(o.id);
      this.avisos.sucesso(acao === 'receber' ? 'Recebimento registrado' : 'Divergência aceita');
      await this.depoisDeAlterar(o.id);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected revisar(): void {
    const o = this.ordem();
    if (!o) return;
    this.edicao.set({
      emailFornecedor: o.emailFornecedor ?? '',
      contatoFornecedor: o.contatoFornecedor ?? '',
      condicaoPagamento: o.condicaoPagamento ?? '',
      formaPagamento: o.formaPagamento ?? '',
      frete: o.valorFrete ? formatarDecimal(o.valorFrete) : '',
      desconto: o.valorDesconto ? formatarDecimal(o.valorDesconto) : '',
      previsaoEntrega: o.previsaoEntrega?.slice(0, 10) ?? '',
      observacao: o.observacao ?? '',
      motivo: '',
    });
    this.aprovadores.set([]);
    this.idAprovador.set(null);
    this.tentouSalvar.set(false);
    this.revisando.set(true);
  }

  protected editar(campo: keyof ReturnType<ComprovanteOrdem['edicao']>, valor: string): void {
    this.edicao.update(e => ({ ...e, [campo]: valor }));
  }

  protected async salvarRevisao(): Promise<void> {
    const o = this.ordem();
    if (!o || this.ocupado()) return;
    const e = this.edicao();
    const acima = this.acimaDoAprovado();
    this.tentouSalvar.set(true);
    if (this.faltaRevisao()) {
      this.avisos.info(this.faltaRevisao()!);
      return;
    }
    this.ocupado.set(true);
    try {
      await this.servico.editar(o.id, {
        emailFornecedor: e.emailFornecedor.trim() || null,
        contatoFornecedor: e.contatoFornecedor.trim() || null,
        condicaoPagamento: e.condicaoPagamento.trim() || null,
        formaPagamento: e.formaPagamento.trim() || null,
        valorFrete: lerDecimal(e.frete) ?? 0,
        valorDesconto: lerDecimal(e.desconto) ?? 0,
        previsaoEntrega: e.previsaoEntrega || null,
        observacao: e.observacao.trim() || null,
        idAprovador: acima ? this.idAprovador() : null,
        motivoRevisao: acima ? e.motivo.trim() : null,
      });
      this.revisando.set(false);
      const aprovador = this.aprovadores().find(a => a.idUsuario === this.idAprovador())?.nome;
      this.avisos.sucesso(acima ? `Revisão enviada para ${aprovador ?? 'aprovação'}` : 'Alterações salvas');
      await this.depoisDeAlterar(o.id);
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async copiarLink(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.avisos.sucesso('Link do fornecedor copiado');
    } catch {
      this.avisos.info(url);
    }
  }

  private async depoisDeAlterar(id: number): Promise<void> {
    this.alterada.emit();
    await this.carregar(id);
  }
}
