import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth';
import { AvisosService } from '../../core/avisos';
import { CampoData } from '../../shared/campo-data';
import { Dialogo } from '../../shared/dialogo';
import { Icone } from '../../shared/icone';
import { diaDe, Tarefa, TarefasService, TipoTarefa, TIPOS } from './tarefas.service';

@Component({
  selector: 'of-tarefa-dialogo',
  imports: [Dialogo, Icone, CampoData, FormsModule],
  template: `
    <of-dialogo [titulo]="tarefa() ? 'Editar tarefa' : 'Nova tarefa'" [aberto]="aberto()" [obrigatorios]="true" (fechado)="fechado.emit()">
      <div class="form-grade">
        <label class="campo obrigatorio fg-6">
          <span>Título</span>
          <input type="text" maxlength="150" placeholder="Ex.: Ligar para o fornecedor sobre o prazo" [value]="titulo()" (input)="titulo.set($any($event.target).value)" />
        </label>
        <div class="campo fg-6">
          <span>Tipo</span>
          <div class="trd-tipos" role="radiogroup" aria-label="Tipo da tarefa">
            @for (t of tipos; track t.id) {
              <button type="button" role="radio" class="trd-tipo" [attr.aria-checked]="tipo() === t.id" (click)="tipo.set(t.id)"><of-icone [nome]="t.icone" /> {{ t.rotulo }}</button>
            }
          </div>
        </div>
        <div class="campo fg-3"><span>Prazo</span><of-data rotulo="Prazo" [ngModel]="data()" (ngModelChange)="data.set($event ?? '')" /></div>
        <label class="campo fg-3"><span>Hora</span><input type="time" class="num" [value]="hora()" (input)="hora.set($any($event.target).value)" /></label>
        @if (pessoas().length > 1) {
          <label class="campo fg-3">
            <span>Responsável</span>
            <select [ngModel]="responsavel()" (ngModelChange)="responsavel.set(+$event)">
              @for (p of pessoas(); track p.id) { <option [ngValue]="p.id">{{ p.nome }}</option> }
            </select>
          </label>
        }
        @if (solicitacoes().length) {
          <label class="campo" [class.fg-3]="pessoas().length > 1" [class.fg-6]="pessoas().length <= 1">
            <span>Solicitação</span>
            <select [ngModel]="solicitacao()" (ngModelChange)="solicitacao.set($event)">
              <option [ngValue]="null">Nenhuma</option>
              @for (s of solicitacoes(); track s.id) { <option [ngValue]="s.id">{{ s.rotulo }}</option> }
            </select>
          </label>
        }
        <label class="campo fg-6">
          <span>Descrição</span>
          <textarea rows="3" maxlength="2000" class="trd-texto" placeholder="O que precisa ser feito, com quem falar" [value]="descricao()" (input)="descricao.set($any($event.target).value)"></textarea>
        </label>
      </div>
      @if (erro()) { <p class="trd-erro" role="alert">{{ erro() }}</p> }
      <ng-container rodape>
        @if (tarefa()) {
          @if (confirmando()) {
            <span class="trd-confirma">Excluir de vez?</span>
            <button type="button" class="btn trd-perigo" [disabled]="ocupado()" (click)="excluir()"><of-icone nome="lixo" /> Sim, excluir</button>
            <button type="button" class="btn btn-fantasma" (click)="confirmando.set(false)">Não</button>
          } @else {
            <button type="button" class="btn btn-fantasma trd-excluir" (click)="confirmando.set(true)"><of-icone nome="lixo" /> Excluir</button>
          }
        }
        @if (!confirmando()) {
          <button type="button" class="btn btn-fantasma" (click)="fechado.emit()">Cancelar</button>
          <button type="button" class="btn btn-primario" [disabled]="ocupado()" (click)="salvar()"><of-icone nome="check" /> {{ tarefa() ? 'Salvar alterações' : 'Criar tarefa' }}</button>
        }
      </ng-container>
    </of-dialogo>
  `,
  styles: `
    .trd-tipos { display: flex; flex-wrap: wrap; gap: 6px; }
    .trd-tipo { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border: 1px solid var(--borda-forte); border-radius: 999px; background: transparent; color: var(--tinta-2); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; transition: background var(--t-2) var(--curva), color var(--t-2) var(--curva), border-color var(--t-2) var(--curva); }
    .trd-tipo:hover { color: var(--tinta); border-color: var(--tinta-2); }
    .trd-tipo[aria-checked="true"] { background: var(--ciano-fundo); border-color: var(--acao); color: var(--acao); }
    .trd-texto { field-sizing: content; min-height: 84px; max-height: 260px; resize: none; }
    .trd-erro { margin: 12px 0 0; color: var(--erro); font-size: 14px; font-weight: 600; }
    .trd-excluir { margin-right: auto; color: var(--erro); }
    .trd-confirma { margin-right: 4px; color: var(--erro); font-size: 14px; font-weight: 600; }
    .trd-perigo { border-color: var(--erro); background: transparent; color: var(--erro); }
    .trd-perigo:hover { background: var(--erro-fundo); }
  `,
})
export class TarefaDialogo {
  private readonly servico = inject(TarefasService);
  private readonly avisos = inject(AvisosService);
  private readonly auth = inject(AuthService);

  readonly aberto = input(false);
  readonly tarefa = input<Tarefa | null>(null);
  readonly prazoInicial = input<string | null>(null);
  readonly solicitacoes = input<{ id: number; rotulo: string }[]>([]);
  readonly fechado = output<void>();

  protected readonly tipos = TIPOS;
  protected readonly titulo = signal('');
  protected readonly tipo = signal<TipoTarefa>('ligar');
  protected readonly data = signal('');
  protected readonly hora = signal('09:00');
  protected readonly responsavel = signal(0);
  protected readonly solicitacao = signal<number | null>(null);
  protected readonly descricao = signal('');
  protected readonly erro = signal<string | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly pessoas = computed(() => {
    const eu = this.auth.usuario();
    return eu ? [{ id: eu.id, nome: `${eu.nome} (você)` }, ...this.servico.equipe()] : this.servico.equipe();
  });

  constructor() {
    effect(() => {
      if (!this.aberto()) return;
      const t = this.tarefa();
      const inicial = this.prazoInicial();
      untracked(() => {
        const prazo = t?.prazo ? new Date(t.prazo) : null;
        this.titulo.set(t?.titulo ?? '');
        this.tipo.set(t?.tipo ?? 'ligar');
        this.data.set(prazo ? diaDe(prazo) : inicial ?? diaDe(new Date()));
        this.hora.set(prazo ? prazo.toTimeString().slice(0, 5) : '09:00');
        this.responsavel.set(t?.idResponsavel ?? this.auth.usuario()?.id ?? 0);
        this.solicitacao.set(t?.idSolicitacao ?? null);
        this.descricao.set(t?.descricao ?? '');
        this.erro.set(null);
        this.confirmando.set(false);
      });
    });
  }

  protected async salvar(): Promise<void> {
    if (this.ocupado()) return;
    if (!this.titulo().trim()) {
      this.erro.set('Informe o título da tarefa.');
      return;
    }
    this.ocupado.set(true);
    try {
      await this.servico.salvar(this.tarefa()?.id ?? null, {
        titulo: this.titulo().trim(),
        descricao: this.descricao().trim() || null,
        tipo: this.tipo(),
        prazo: this.data() ? new Date(`${this.data()}T${this.hora() || '09:00'}:00`).toISOString() : null,
        idResponsavel: this.responsavel() || null,
        idSolicitacao: this.solicitacao(),
      });
      this.avisos.sucesso(this.tarefa() ? 'Tarefa atualizada' : 'Tarefa criada');
      this.fechado.emit();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }

  protected async excluir(): Promise<void> {
    const t = this.tarefa();
    if (!t || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.servico.excluir(t.id);
      this.avisos.sucesso('Tarefa excluída');
      this.fechado.emit();
    } catch (erro) {
      this.avisos.erro(erro);
    } finally {
      this.ocupado.set(false);
    }
  }
}
