import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { Carregando } from '../../shared/carregando';
import { Dialogo } from '../../shared/dialogo';
import { Icone } from '../../shared/icone';
import { Marca } from '../../shared/marca';
import {
  ItemPortalFornecedor,
  OrdemPortalFornecedor,
  PortalFornecedorService,
} from './portal-fornecedor.service';

export type EstadoPortalFornecedor = 'formulario' | 'enviada' | 'recusada';

@Component({
  selector: 'of-portal-fornecedor',
  standalone: true,
  imports: [Carregando, Dialogo, Icone, Marca],
  templateUrl: './portal-fornecedor.component.html',
  styleUrl: './portal-fornecedor.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PortalFornecedorComponent implements OnInit {
  private readonly servico = inject(PortalFornecedorService);

  readonly token = input<string | null>(null);

  protected readonly dados = signal<OrdemPortalFornecedor | null>(null);
  protected readonly ordem = computed(() => this.dados()!);
  protected readonly itens = signal<ItemPortalFornecedor[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal('');
  protected readonly recusaAberta = signal<boolean>(false);
  protected readonly motivoRecusa = signal<string>('');
  protected readonly erroRecusa = signal<string>('');
  protected readonly enviando = signal<boolean>(false);
  protected readonly estadoResultado = signal<EstadoPortalFornecedor>('formulario');

  protected readonly formularioValido = computed(() =>
    this.itens().every(
      item =>
        Number.isFinite(item.quantidadeConfirmada) &&
        item.quantidadeConfirmada >= 0 &&
        Number.isFinite(item.prazoEntregaDias) &&
        item.prazoEntregaDias >= 0
    )
  );

  async ngOnInit(): Promise<void> {
    const token = this.token();
    try {
      if (!token) throw new Error();
      const dados = await this.servico.obterOrdem(token);
      this.dados.set(dados);
      this.itens.set(dados.itens.map(item => ({ ...item })));
      if (dados.respondida) {
        this.estadoResultado.set('enviada');
      }
    } catch {
      this.erro.set('Este link não é válido ou já expirou. Peça um novo link ao comprador.');
    } finally {
      this.carregando.set(false);
    }
  }

  protected valorNumerico(n: number): string {
    return Number.isFinite(n) ? String(n) : '';
  }

  protected atualizarQuantidade(idItem: number, valorBruto: string): void {
    const vazio = valorBruto.trim() === '';
    const numero = vazio ? Number.NaN : Number(valorBruto.replace(',', '.'));
    this.itens.update(lista =>
      lista.map(item =>
        item.id === idItem
          ? { ...item, quantidadeConfirmada: Number.isFinite(numero) && numero >= 0 ? numero : Number.NaN }
          : item
      )
    );
  }

  protected atualizarPrazo(idItem: number, valorBruto: string): void {
    const vazio = valorBruto.trim() === '';
    const numero = vazio ? Number.NaN : Math.trunc(Number(valorBruto));
    this.itens.update(lista =>
      lista.map(item =>
        item.id === idItem
          ? { ...item, prazoEntregaDias: Number.isFinite(numero) && numero >= 0 ? numero : Number.NaN }
          : item
      )
    );
  }

  protected atualizarMarcaModelo(idItem: number, valor: string): void {
    this.itens.update(lista =>
      lista.map(item => (item.id === idItem ? { ...item, marcaModelo: valor } : item))
    );
  }

  protected atualizarObservacao(idItem: number, valor: string): void {
    this.itens.update(lista =>
      lista.map(item => (item.id === idItem ? { ...item, observacao: valor } : item))
    );
  }

  protected abrirRecusa(): void {
    this.erroRecusa.set('');
    this.recusaAberta.set(true);
  }

  protected fecharRecusa(): void {
    if (!this.recusaAberta()) return;
    this.recusaAberta.set(false);
    this.erroRecusa.set('');
  }

  protected atualizarMotivoRecusa(valor: string): void {
    this.motivoRecusa.set(valor);
    if (this.erroRecusa()) {
      this.erroRecusa.set('');
    }
  }

  protected voltarFormulario(): void {
    this.estadoResultado.set('formulario');
  }

  protected async confirmarEnvio(): Promise<void> {
    if (this.enviando() || !this.formularioValido()) return;
    this.enviando.set(true);
    try {
      await this.servico.enviarResposta(this.token()!, this.itens());
      this.estadoResultado.set('enviada');
    } catch {
      this.erro.set('Não foi possível enviar a resposta. Confira a conexão e tente de novo.');
    } finally {
      this.enviando.set(false);
    }
  }

  protected async confirmarRecusa(): Promise<void> {
    if (this.enviando()) return;
    const motivo = this.motivoRecusa().trim();
    if (!motivo) {
      this.erroRecusa.set('Informe o motivo da recusa antes de confirmar.');
      return;
    }
    this.enviando.set(true);
    try {
      await this.servico.recusarOrdem(this.token()!, motivo);
      this.recusaAberta.set(false);
      this.estadoResultado.set('recusada');
    } catch {
      this.erroRecusa.set('Não foi possível registrar a recusa. Tente de novo.');
    } finally {
      this.enviando.set(false);
    }
  }
}
