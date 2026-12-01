import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AvisosService } from '../../core/avisos';
import { CampoData } from '../../shared/campo-data';
import { Carregando } from '../../shared/carregando';
import { Dialogo } from '../../shared/dialogo';
import { digitos, formatarCnpj, formatarDocumento, formatarMoeda, formatarTelefone, lerDecimal } from '../../shared/formatos';
import { Icone, NomeIcone } from '../../shared/icone';
import { numeroOc, numeroSc } from '../../shared/situacoes';
import { imprimirOrdem } from './impressao-ordem';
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
  imports: [Dialogo, Icone, Carregando, DatePipe, FormsModule, CampoData, LinhaTempo],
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

  protected imprimir(): void {
    const o = this.ordem();
    if (!o) return;
    imprimirOrdem(o);
    this.impresso.set(true);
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
      frete: o.valorFrete ? String(o.valorFrete).replace('.', ',') : '',
      desconto: o.valorDesconto ? String(o.valorDesconto).replace('.', ',') : '',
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
