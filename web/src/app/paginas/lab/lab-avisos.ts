import { Component, inject } from '@angular/core';
import { Aviso, AvisosService, ModeloAviso } from '../../core/avisos';
import { AvisoItem } from '../../shared/avisos-ilha';

const modelos: { id: ModeloAviso; nome: string; descricao: string }[] = [
  { id: 'cartao', nome: 'Cartão', descricao: 'Canto superior direito, com título, texto e ícone sólido.' },
  { id: 'faixa', nome: 'Faixa', descricao: 'Canto inferior direito, uma linha escura e discreta, estilo mensagem do sistema.' },
  { id: 'ilha', nome: 'Pílula', descricao: 'Canto superior direito, cápsula clara de uma linha.' },
];

const exemplos: Aviso[] = [
  { id: -1, tipo: 'sucesso', titulo: 'Tudo certo', texto: 'Solicitação 1042 enviada para aprovação.', duracao: 0, pausado: false },
  { id: -2, tipo: 'erro', titulo: 'Não foi possível concluir', texto: 'O servidor está fora do ar ou reiniciando. Tente de novo em instantes.', duracao: 0, pausado: false },
  { id: -3, tipo: 'info', titulo: 'Aviso', texto: 'Ordem 318 removida.', duracao: 0, pausado: false, acao: { rotulo: 'Desfazer', executar: () => {} } },
];

@Component({
  selector: 'of-lab-avisos',
  imports: [AvisoItem],
  template: `
    <section class="lab">
      <header class="lab-topo">
        <h1 class="titulo-pagina">Lab de avisos</h1>
        <p class="lab-sub">Escolha o modelo. A escolha já vale para o sistema todo neste navegador.</p>
      </header>

      <div class="lab-modelos" role="radiogroup" aria-label="Modelo de aviso">
        @for (m of modelos; track m.id) {
          <button type="button" role="radio" class="lab-modelo" [class.lab-ativo]="avisos.modelo() === m.id"
            [attr.aria-checked]="avisos.modelo() === m.id" (click)="avisos.definirModelo(m.id)">
            <span class="lab-nome">{{ m.nome }}</span>
            <span class="lab-desc">{{ m.descricao }}</span>
            <div class="lab-previa">
              @for (e of exemplos; track e.id) {
                <of-aviso [aviso]="e" [modelo]="m.id" [estatico]="true" />
              }
            </div>
          </button>
        }
      </div>

      <div class="lab-disparos">
        <span class="lab-rotulo">Disparar de verdade</span>
        <button type="button" class="btn" (click)="avisos.sucesso('Solicitação 1042 enviada para aprovação.')">Sucesso</button>
        <button type="button" class="btn" (click)="avisos.info('Você tem 2 aprovações pendentes.')">Informação</button>
        <button type="button" class="btn" (click)="avisos.erro('O servidor está fora do ar ou reiniciando. Tente de novo em instantes.')">Erro</button>
        <button type="button" class="btn" (click)="comAcao()">Com “Desfazer”</button>
      </div>
    </section>
  `,
  styles: `
    :host { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow-y: auto; }
    .lab { display: flex; flex-direction: column; gap: 20px; padding: 24px; max-width: 1280px; }
    .lab-topo { display: flex; flex-direction: column; gap: 4px; }
    .lab-sub { color: var(--tinta-2); }
    .lab-modelos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .lab-modelo { display: flex; flex-direction: column; align-items: stretch; gap: 6px; padding: 16px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-solida); color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: border-color var(--t-3) var(--curva), box-shadow var(--t-3) var(--curva); }
    .lab-modelo:hover { border-color: var(--borda-forte); }
    .lab-ativo, .lab-ativo:hover { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .lab-nome { font-weight: 600; }
    .lab-desc { font-size: 14.5px; color: var(--tinta-2); }
    .lab-previa { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; padding: 16px; border-radius: 10px; background: var(--fundo); pointer-events: none; }
    .lab-disparos { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .lab-rotulo { font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); margin-right: 4px; }
    @media (max-width: 1100px) { .lab-modelos { grid-template-columns: 1fr; } }
    @media (max-width: 600px) { .lab { padding: 16px; } }
  `,
})
export class LabAvisos {
  protected readonly avisos = inject(AvisosService);
  protected readonly modelos = modelos;
  protected readonly exemplos = exemplos;

  protected comAcao(): void {
    this.avisos.info('Ordem 318 removida.', { rotulo: 'Desfazer', executar: () => this.avisos.sucesso('Ordem 318 restaurada.') });
  }
}
