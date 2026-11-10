import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from '../../core/auth';
import { Prioridade, SolicitacaoResumo } from '../../core/modelos';
import { numeroSc } from '../../shared/situacoes';

export type TomPrioridade = 'urgent' | 'high' | 'normal' | 'low';

export interface CotacaoFilaItem {
  id: string;
  solicitacaoId: number;
  date: string;
  priority: string;
  prioridadeCodigo: Prioridade;
  tone: TomPrioridade;
  title: string;
  summary: string;
  department: string;
  departmentInitials: string;
  assumed?: boolean;
}

export const FILA_COTACAO_INICIAL: CotacaoFilaItem[] = [
  {
    id: 'SOL-2026-0189',
    solicitacaoId: 189,
    date: '04 NOV 2026 · 09:42',
    priority: 'Urgente',
    prioridadeCodigo: 'URGENTE',
    tone: 'urgent',
    title: 'Notebooks para equipe de desenvolvimento',
    summary: '12 × Notebook 16 GB RAM · 12 × Dock station USB-C',
    department: 'Tecnologia',
    departmentInitials: 'TE',
  },
  {
    id: 'SOL-2026-0184',
    solicitacaoId: 184,
    date: '03 NOV 2026 · 16:28',
    priority: 'Urgente',
    prioridadeCodigo: 'URGENTE',
    tone: 'urgent',
    title: 'Licenças anuais de software de design',
    summary: '18 × Licença profissional · Plano anual corporativo',
    department: 'Marketing',
    departmentInitials: 'MA',
  },
  {
    id: 'SOL-2026-0191',
    solicitacaoId: 191,
    date: '04 NOV 2026 · 11:05',
    priority: 'Alta',
    prioridadeCodigo: 'ALTA',
    tone: 'high',
    title: 'Equipamentos de proteção individual',
    summary: '6 itens · Capacetes, luvas e óculos de proteção',
    department: 'Operações',
    departmentInitials: 'OP',
  },
  {
    id: 'SOL-2026-0187',
    solicitacaoId: 187,
    date: '04 NOV 2026 · 08:17',
    priority: 'Alta',
    prioridadeCodigo: 'ALTA',
    tone: 'high',
    title: 'Mobiliário para nova sala de reunião',
    summary: '1 × Mesa 12 lugares · 12 × Cadeiras ergonômicas',
    department: 'Facilities',
    departmentInitials: 'FA',
  },
  {
    id: 'SOL-2026-0182',
    solicitacaoId: 182,
    date: '03 NOV 2026 · 14:50',
    priority: 'Normal',
    prioridadeCodigo: 'NORMAL',
    tone: 'normal',
    title: 'Material de escritório — reposição mensal',
    summary: '14 itens · Papelaria e suprimentos administrativos',
    department: 'Administrativo',
    departmentInitials: 'AD',
  },
  {
    id: 'SOL-2026-0179',
    solicitacaoId: 179,
    date: '03 NOV 2026 · 10:36',
    priority: 'Normal',
    prioridadeCodigo: 'NORMAL',
    tone: 'normal',
    title: 'Serviço de manutenção preventiva',
    summary: '4 × Equipamentos de climatização · Unidade Centro',
    department: 'Facilities',
    departmentInitials: 'FA',
  },
];

const ROTULO_PRIORIDADE: Record<Prioridade, { rotulo: string; tom: TomPrioridade }> = {
  URGENTE: { rotulo: 'Urgente', tom: 'urgent' },
  ALTA: { rotulo: 'Alta', tom: 'high' },
  NORMAL: { rotulo: 'Normal', tom: 'normal' },
  BAIXA: { rotulo: 'Baixa', tom: 'low' },
};

@Injectable({ providedIn: 'root' })
export class CotacaoService {
  private readonly http = inject(HttpClient);

  async listarFila(): Promise<CotacaoFilaItem[]> {
    const resposta = await firstValueFrom(this.http.get<SolicitacaoResumo[]>(`${API}/cotacoes/fila`));
    if (!resposta || resposta.length === 0) {
      return FILA_COTACAO_INICIAL;
    }
    return resposta.map(s => this.mapearResumo(s));
  }

  assumir(solicitacaoId: number): Promise<unknown> {
    return firstValueFrom(this.http.post(`${API}/solicitacoes/${solicitacaoId}/assumir`, null));
  }

  private mapearResumo(s: SolicitacaoResumo): CotacaoFilaItem {
    const infoPrioridade = ROTULO_PRIORIDADE[s.prioridade] ?? ROTULO_PRIORIDADE.NORMAL;
    const dataRef = s.dataEnvio ?? s.dataCriacao;
    return {
      id: numeroSc(s.numero),
      solicitacaoId: s.id,
      date: this.formatarData(dataRef),
      priority: infoPrioridade.rotulo,
      prioridadeCodigo: s.prioridade,
      tone: infoPrioridade.tom,
      title: s.titulo,
      summary: `${s.quantidadeItens} ${s.quantidadeItens === 1 ? 'item solicitado' : 'itens solicitados'} · ${s.filial}`,
      department: s.departamento,
      departmentInitials: s.departamento.slice(0, 2).toUpperCase(),
      assumed: s.situacao === 'Q',
    };
  }

  private formatarData(iso: string): string {
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return iso;
    const dia = String(data.getDate()).padStart(2, '0');
    const meses = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
    const mes = meses[data.getMonth()];
    const ano = data.getFullYear();
    const hora = String(data.getHours()).padStart(2, '0');
    const min = String(data.getMinutes()).padStart(2, '0');
    return `${dia} ${mes} ${ano} · ${hora}:${min}`;
  }
}
