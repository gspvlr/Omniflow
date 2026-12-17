import { Component, inject } from '@angular/core';
import { ProgressoService } from '../../core/progresso';
import { Carregando, definirModeloCarregamento, ModeloCarregamento, modeloCarregamento } from '../../shared/carregando';

const modelos: { id: ModeloCarregamento; nome: string; descricao: string }[] = [
  { id: 'traco', nome: 'Traço da marca', descricao: 'A linha nas cores da logo se desenha no meio da lista, como no CRM.' },
  { id: 'esqueleto', nome: 'Esqueleto', descricao: 'Blocos cinza no formato das linhas; o conteúdo entra no mesmo lugar, sem pulo.' },
  { id: 'barra', nome: 'Só a barra no topo', descricao: 'A lista fica vazia e a barra de 2 px corre no alto da tela.' },
];

@Component({
  selector: 'of-lab-carregamento',
  imports: [Carregando],
  template: `
    <section class="lab">
      <header class="lab-topo">
        <h1 class="titulo-pagina">Lab de carregamento</h1>
        <p class="lab-sub">Escolha como as listas aparecem enquanto carregam. A escolha já vale para o sistema todo neste navegador.</p>
      </header>

      <div class="lab-modelos" role="radiogroup" aria-label="Modelo de carregamento">
        @for (m of modelos; track m.id) {
          <button type="button" role="radio" class="lab-modelo" [class.lab-ativo]="atual() === m.id" [attr.aria-checked]="atual() === m.id" (click)="escolher(m.id)">
            <span class="lab-nome">{{ m.nome }}</span>
            <span class="lab-desc">{{ m.descricao }}</span>
            <div class="lab-previa">
              @if (m.id === 'barra') { <span class="lab-barra"></span> }
              <span class="lab-cab"><span></span><span></span><span></span></span>
              <of-carregando [modelo]="m.id" [lista]="true" />
            </div>
          </button>
        }
      </div>

      <div class="lab-disparos">
        <span class="lab-rotulo">Ver de verdade</span>
        <button type="button" class="btn btn-primario" (click)="simular()">Simular resposta lenta</button>
        <span class="lab-dica">Mostra a barra do topo e o botão ocupado por 2 segundos.</span>
      </div>
    </section>
  `,
  styles: `
    :host { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow-y: auto; }
    .lab { display: flex; flex-direction: column; gap: 20px; padding: 24px; max-width: 1280px; }
    .lab-topo { display: flex; flex-direction: column; gap: 4px; }
    .lab-sub, .lab-dica { color: var(--tinta-2); }
    .lab-modelos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
    .lab-modelo { display: flex; flex-direction: column; align-items: stretch; gap: 6px; padding: 16px; border: 1px solid var(--borda); border-radius: 12px; background: var(--superficie-solida); color: var(--tinta); font: inherit; text-align: left; cursor: pointer; transition: border-color var(--t-3) var(--curva), box-shadow var(--t-3) var(--curva); }
    .lab-modelo:hover { border-color: var(--borda-forte); }
    .lab-ativo, .lab-ativo:hover { border-color: var(--acao); box-shadow: 0 0 0 3px var(--ciano-fundo); }
    .lab-nome { font-weight: 600; }
    .lab-desc { min-height: 42px; font-size: 14.5px; color: var(--tinta-2); }
    .lab-previa { position: relative; height: 330px; overflow: hidden; margin-top: 10px; border: 1px solid var(--borda); border-radius: 10px; background: var(--superficie-solida); pointer-events: none; }
    .lab-cab { display: flex; gap: 10px; padding: 12px 16px; border-bottom: 1px solid var(--borda); }
    .lab-cab span { height: 8px; width: 60px; border-radius: 4px; background: var(--acao); opacity: .35; }
    .lab-barra { position: absolute; top: 0; left: 0; right: 0; height: 2px; overflow: hidden; }
    .lab-barra::before { content: ''; position: absolute; inset: 0 auto 0 0; width: 38%; background: linear-gradient(90deg, transparent, var(--acao) 30%, var(--primario) 70%, transparent); animation: lab-correr 1.1s cubic-bezier(.45, .05, .35, 1) infinite; }
    @keyframes lab-correr { from { transform: translateX(-100%); } to { transform: translateX(270%); } }
    .lab-disparos { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
    .lab-rotulo { font-size: 12.5px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
    @media (max-width: 1100px) { .lab-modelos { grid-template-columns: 1fr; } }
    @media (max-width: 600px) { .lab { padding: 16px; } }
  `,
})
export class LabCarregamento {
  private readonly progresso = inject(ProgressoService);
  protected readonly modelos = modelos;
  protected readonly atual = modeloCarregamento;

  protected escolher(modelo: ModeloCarregamento): void {
    definirModeloCarregamento(modelo);
  }

  protected simular(): void {
    this.progresso.iniciar();
    setTimeout(() => this.progresso.terminar(), 2000);
  }
}
