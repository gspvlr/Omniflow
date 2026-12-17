import { Carregando } from '../../shared/carregando';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AvisosService } from '../../core/avisos';
import { PreferenciasService } from '../../core/preferencias';
import { contem } from '../../shared/filtros/filtros';
import { Icone } from '../../shared/icone';
import { numeroSc } from '../../shared/situacoes';
import { TarefaDialogo } from './tarefa-dialogo';
import { atrasada, diaDe, diaDoPrazo, TIPO, Tarefa, TarefasService, TipoTarefa, TIPOS } from './tarefas.service';

type Visao = 'lista' | 'quadro' | 'calendario';
type Periodo = 'todos' | 'atrasadas' | 'hoje' | 'semana' | 'mes';

interface Preferencia {
  visao: Visao;
  periodo: Periodo;
  tipo: TipoTarefa | null;
  concluidas: boolean;
}

const CHAVE = 'tarefas.v1';
const PADRAO: Preferencia = { visao: 'lista', periodo: 'todos', tipo: null, concluidas: false };
const DIA = 86400000;

@Component({
  selector: 'of-tarefas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Carregando, Icone, TarefaDialogo, NgTemplateOutlet],
  templateUrl: './tarefas.html',
  styleUrl: './tarefas.css',
})
export class Tarefas implements OnInit {
  protected readonly servico = inject(TarefasService);
  private readonly avisos = inject(AvisosService);
  private readonly preferencias = inject(PreferenciasService);
  private readonly router = inject(Router);

  readonly equipe = input(false);
  readonly solicitacoes = input<{ id: number; rotulo: string }[]>([]);

  protected readonly tipos = TIPOS;
  protected readonly tipo = (t: Tarefa) => TIPO.get(t.tipo)!;
  protected readonly numeroSc = numeroSc;
  protected readonly atrasada = atrasada;
  protected readonly visoes: { id: Visao; rotulo: string; icone: 'lista' | 'quadro' | 'calendario' }[] = [
    { id: 'lista', rotulo: 'Lista', icone: 'lista' },
    { id: 'quadro', rotulo: 'Quadro', icone: 'quadro' },
    { id: 'calendario', rotulo: 'Calendário', icone: 'calendario' },
  ];
  protected readonly periodos: { id: Periodo; rotulo: string }[] = [
    { id: 'todos', rotulo: 'Qualquer prazo' },
    { id: 'atrasadas', rotulo: 'Atrasadas' },
    { id: 'hoje', rotulo: 'Hoje' },
    { id: 'semana', rotulo: 'Próximos 7 dias' },
    { id: 'mes', rotulo: 'Este mês' },
  ];

  protected readonly visao = signal<Visao>(PADRAO.visao);
  protected readonly periodo = signal<Periodo>(PADRAO.periodo);
  protected readonly filtroTipo = signal<TipoTarefa | null>(PADRAO.tipo);
  protected readonly filtroResponsavel = signal<number | null>(null);
  protected readonly concluidas = signal(PADRAO.concluidas);
  protected readonly busca = signal('');
  protected readonly filtrosAbertos = signal(false);
  protected readonly personalizarAberto = signal(false);
  protected readonly editando = signal<Tarefa | null>(null);
  protected readonly dialogoAberto = signal(false);
  protected readonly prazoInicial = signal<string | null>(null);
  protected readonly mes = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  protected readonly diaSelecionado = signal(diaDe(new Date()));

  protected readonly qtdFiltros = computed(() => (this.periodo() !== 'todos' ? 1 : 0) + (this.filtroTipo() ? 1 : 0) + (this.filtroResponsavel() ? 1 : 0));
  protected readonly responsaveis = computed(() => [...new Map(this.servico.lista().map(t => [t.idResponsavel, t.responsavel])).entries()].map(([id, nome]) => ({ id, nome })));

  protected readonly filtradas = computed(() => {
    const hoje = diaDe(new Date());
    const semana = diaDe(new Date(Date.now() + 7 * DIA));
    const mes = hoje.slice(0, 7);
    const busca = this.busca().trim();
    return this.servico.lista().filter(t => {
      const dia = diaDoPrazo(t);
      if (!this.concluidas() && t.concluidaEm) return false;
      if (this.filtroTipo() && t.tipo !== this.filtroTipo()) return false;
      if (this.filtroResponsavel() && t.idResponsavel !== this.filtroResponsavel()) return false;
      if (busca && !contem(`${t.titulo} ${t.descricao ?? ''} ${t.tituloSolicitacao ?? ''}`, busca)) return false;
      switch (this.periodo()) {
        case 'atrasadas': return atrasada(t);
        case 'hoje': return dia === hoje;
        case 'semana': return !!dia && dia >= hoje && dia <= semana;
        case 'mes': return !!dia && dia.startsWith(mes);
        default: return true;
      }
    });
  });

  protected readonly colunas = computed(() => {
    const hoje = diaDe(new Date());
    const amanha = diaDe(new Date(Date.now() + DIA));
    const grupos = [
      { id: 'atrasadas', rotulo: 'Atrasadas', tom: 'erro', itens: [] as Tarefa[] },
      { id: 'hoje', rotulo: 'Hoje', tom: 'acao', itens: [] as Tarefa[] },
      { id: 'amanha', rotulo: 'Amanhã', tom: 'neutro', itens: [] as Tarefa[] },
      { id: 'proximos', rotulo: 'Próximos dias', tom: 'neutro', itens: [] as Tarefa[] },
      { id: 'sem', rotulo: 'Sem prazo', tom: 'neutro', itens: [] as Tarefa[] },
      { id: 'feitas', rotulo: 'Concluídas', tom: 'sucesso', itens: [] as Tarefa[] },
    ];
    const porId = new Map(grupos.map(g => [g.id, g]));
    for (const t of this.filtradas()) {
      const dia = diaDoPrazo(t);
      const chave = t.concluidaEm ? 'feitas' : !dia ? 'sem' : dia < hoje ? 'atrasadas' : dia === hoje ? 'hoje' : dia === amanha ? 'amanha' : 'proximos';
      porId.get(chave)!.itens.push(t);
    }
    return grupos.filter(g => g.id !== 'feitas' || this.concluidas());
  });

  protected readonly rotuloMes = computed(() => this.mes().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase()));
  protected readonly calendario = computed(() => {
    const primeiro = this.mes();
    const inicio = new Date(primeiro.getFullYear(), primeiro.getMonth(), 1 - ((primeiro.getDay() + 6) % 7));
    const porDia = new Map<string, Tarefa[]>();
    for (const t of this.filtradas()) {
      const dia = diaDoPrazo(t);
      if (dia) porDia.set(dia, [...(porDia.get(dia) ?? []), t]);
    }
    const hoje = diaDe(new Date());
    return Array.from({ length: 42 }, (_, i) => {
      const data = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
      const chave = diaDe(data);
      return { chave, dia: data.getDate(), doMes: data.getMonth() === primeiro.getMonth(), hoje: chave === hoje, tarefas: porDia.get(chave) ?? [] };
    });
  });
  protected readonly tarefasDiaSelecionado = computed(() => this.calendario().find(d => d.chave === this.diaSelecionado())?.tarefas ?? []);
  protected readonly rotuloDiaSelecionado = computed(() => {
    const [a, m, d] = this.diaSelecionado().split('-').map(Number);
    return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'long' });
  });

  constructor() {
    effect(() => {
      this.equipe();
      this.filtroResponsavel.set(null);
    });
  }

  async ngOnInit(): Promise<void> {
    const salvo = await this.preferencias.lerJson<Partial<Preferencia>>(CHAVE);
    if (!salvo) return;
    if (this.visoes.some(v => v.id === salvo.visao)) this.visao.set(salvo.visao!);
    if (this.periodos.some(p => p.id === salvo.periodo)) this.periodo.set(salvo.periodo!);
    if (salvo.tipo && TIPO.has(salvo.tipo)) this.filtroTipo.set(salvo.tipo);
    this.concluidas.set(!!salvo.concluidas);
  }

  nova(prazo: string | null = null): void {
    this.editando.set(null);
    this.prazoInicial.set(prazo);
    this.dialogoAberto.set(true);
  }

  protected abrir(t: Tarefa): void {
    this.editando.set(t);
    this.dialogoAberto.set(true);
  }

  protected async marcar(t: Tarefa, evento: Event): Promise<void> {
    evento.stopPropagation();
    try {
      await this.servico.concluir(t, !t.concluidaEm);
      if (!t.concluidaEm) this.avisos.sucesso('Tarefa feita', { rotulo: 'Desfazer', executar: () => this.servico.concluir({ ...t, concluidaEm: new Date().toISOString() }, false) });
    } catch (erro) {
      this.avisos.erro(erro);
    }
  }

  protected abrirSolicitacao(t: Tarefa, evento: Event): void {
    evento.stopPropagation();
    this.router.navigate(['/solicitacoes'], { queryParams: { visao: 'todas', sc: t.idSolicitacao } });
  }

  protected prazoTexto(t: Tarefa): string {
    if (!t.prazo) return 'Sem prazo';
    const data = new Date(t.prazo);
    const dia = diaDe(data);
    const hoje = diaDe(new Date());
    const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (dia === hoje) return `Hoje, ${hora}`;
    if (dia === diaDe(new Date(Date.now() + DIA))) return `Amanhã, ${hora}`;
    return `${data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${hora}`;
  }

  protected mudarMes(passo: number): void {
    this.mes.update(m => new Date(m.getFullYear(), m.getMonth() + passo, 1));
  }

  protected irHoje(): void {
    const hoje = new Date();
    this.mes.set(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
    this.diaSelecionado.set(diaDe(hoje));
  }

  protected limparFiltros(): void {
    this.periodo.set('todos');
    this.filtroTipo.set(null);
    this.filtroResponsavel.set(null);
  }

  protected salvarPadrao(): void {
    this.personalizarAberto.set(false);
    this.preferencias.gravar(CHAVE, { visao: this.visao(), periodo: this.periodo(), tipo: this.filtroTipo(), concluidas: this.concluidas() });
    this.avisos.sucesso('As tarefas vão abrir sempre assim');
  }

  protected restaurarPadrao(): void {
    this.personalizarAberto.set(false);
    this.visao.set(PADRAO.visao);
    this.periodo.set(PADRAO.periodo);
    this.filtroTipo.set(PADRAO.tipo);
    this.concluidas.set(PADRAO.concluidas);
    this.preferencias.gravar(CHAVE, PADRAO);
  }

  protected fecharDialogo(): void {
    this.dialogoAberto.set(false);
    this.editando.set(null);
  }
}
