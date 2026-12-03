import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API } from './auth';
import { PreferenciasService } from './preferencias';

export interface Insignia {
  chave: string; nome: string; categoria: string; raridade: string; origem: string; situacao: string;
  niveis: number[] | null; unidade: string | null; regra: string; porque: string; passos: string[]; link: string | null; falta: string | null;
  icone: string[]; texto: string | null; revelacao: string; pista: string | null; telas: string[] | null;
}
export interface DiaCheckIn { dia: string; situacao: string }
export interface StatusCheckIn {
  feitoHoje: boolean; disponivel: boolean; motivo: string | null; sequencia: number; semana: DiaCheckIn[]; proxima: string | null; faltam: number | null;
  novas: number; feriados: { dia: string; nome: string }[] | null; folga: string | null;
}
export interface PostMural {
  idUsuario: number; nomeUsuario: string; chave: string; nome: string; categoria: string; raridade: string; icone: string[]; iconeTexto: string | null;
  nivel: string | null; concedidaEm: string; eu: boolean; foto: string | null;
}
export interface Conquista {
  chave: string; nome: string; categoria: string; raridade: string; revelacao: string; texto: string; passos: string[]; link: string | null; telas: string[];
  icone: string[]; iconeTexto: string | null; niveis: number[] | null; nivel: string | null; concedidaEm: string | null; atual: number | null; alvo: number | null;
}
export interface InsigniaComResumo { insignia: Insignia; pessoas: number; ultima: string | null; ligada: boolean }
export interface Concessao { id: number; idUsuario: number; nomeUsuario: string; foto: string | null; chave: string; nivel: string | null; periodo: string | null; origem: string; concedidaEm: string; concedidaPor: string | null; motivo: string | null }
export interface MinhaInsignia { insignia: Insignia; nivel: string | null; periodo: string | null; concedidaEm: string; nova: boolean }
export interface MedalhaPerfil { id: string; nome: string; linha: string; nivel: string; icone: string[] | null; forma: string | null; texto: string | null; em: string | null }
export interface ConquistasPerfil { mostrar: boolean; destaque: MedalhaPerfil[] }

export const CATEGORIAS: Record<string, string> = {
  especial: 'Especiais', casa: 'Tempo de casa', passos: 'Primeiros passos', uso: 'Uso do sistema', cultura: 'Cultura e pessoas', lider: 'Liderança', cmp: 'Compras',
};
export const ORDEM_CATEGORIAS = Object.keys(CATEGORIAS);
export const RARIDADES: Record<string, string> = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária', unica: 'Única' };
export const NIVEIS = ['bronze', 'prata', 'ouro'];
export const CHAVE_CONQUISTAS = 'conta.conquistas';
export const MEDALHAS_NO_MENU = 4;

export function metal(raridade: string, nivel: string | null): string {
  return nivel ?? ({ comum: 'bronze', rara: 'prata', epica: 'ouro', lendaria: 'lenda', unica: 'unica' } as Record<string, string>)[raridade] ?? 'ouro';
}

export function forma(categoria: string): string {
  if (categoria === 'especial' || categoria === 'casa') return 'selo';
  if (categoria === 'cmp') return 'hexagono';
  if (categoria === 'cultura' || categoria === 'lider') return 'gota';
  return 'circulo';
}

export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function previa(i: { chave: string; nome: string; raridade: string; categoria: string; icone: string[]; texto?: string | null; iconeTexto?: string | null }, nivel: string | null, em: string | null = null): MedalhaPerfil {
  return {
    id: 'ins:' + i.chave + (nivel ? ':' + nivel : ''), nome: i.nome,
    linha: `${RARIDADES[i.raridade]}${nivel ? ' · ' + capital(nivel) : ''} · ${CATEGORIAS[i.categoria] ?? ''}`,
    nivel: metal(i.raridade, nivel), icone: i.icone, forma: forma(i.categoria), texto: i.icone.length ? null : (i.texto ?? i.iconeTexto ?? '</>'), em,
  };
}

export function perfil(m: MinhaInsignia): MedalhaPerfil {
  return {
    id: 'ins:' + m.insignia.chave, nome: m.insignia.nome,
    linha: `${RARIDADES[m.insignia.raridade]}${m.nivel ? ' · ' + capital(m.nivel) : ''}`,
    nivel: metal(m.insignia.raridade, m.nivel), icone: m.insignia.icone, forma: forma(m.insignia.categoria),
    texto: m.insignia.icone.length ? null : (m.insignia.texto ?? '</>'), em: m.concedidaEm,
  };
}

type Medalhas = { preencher(raiz?: Element | null): Promise<void>; montar(el: Element): Promise<void>; virar(el: Element): void };
let carga: Promise<Medalhas> | null = null;

export function medalhas(): Promise<Medalhas> {
  const w = window as unknown as { omniMedalhas?: Medalhas };
  if (w.omniMedalhas) return Promise.resolve(w.omniMedalhas);
  return (carga ??= new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = '/js/medalhas.js';
    s.onload = () => ok(w.omniMedalhas!);
    s.onerror = erro;
    document.head.appendChild(s);
  }));
}

@Injectable({ providedIn: 'root' })
export class InsigniasService {
  private readonly http = inject(HttpClient);
  private readonly preferencias = inject(PreferenciasService);
  readonly minhas = signal<MinhaInsignia[]>([]);
  readonly checkin = signal<StatusCheckIn | null>(null);
  readonly conquistasPerfil = signal<ConquistasPerfil>({ mostrar: true, destaque: [] });
  readonly versao = signal(0);
  readonly novas = computed(() => this.minhas().filter(m => m.nova));

  private get<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.get<T>(`${API}/insignias${url}`));
  }

  private post<T>(url: string, corpo: unknown = null): Promise<T> {
    return firstValueFrom(this.http.post<T>(`${API}/insignias${url}`, corpo));
  }

  async carregarMinhas(): Promise<MinhaInsignia[]> {
    const m = await this.get<MinhaInsignia[]>('/minhas');
    this.minhas.set(m);
    return m;
  }

  async carregarPerfil(): Promise<void> {
    const p = await this.preferencias.lerJson<ConquistasPerfil>(CHAVE_CONQUISTAS).catch(() => null);
    this.conquistasPerfil.set({ mostrar: p?.mostrar ?? true, destaque: Array.isArray(p?.destaque) ? p!.destaque : [] });
  }

  async salvarPerfil(p: ConquistasPerfil): Promise<void> {
    this.conquistasPerfil.set(p);
    await this.preferencias.gravar(CHAVE_CONQUISTAS, p);
  }

  destaques = computed(() => {
    const p = this.conquistasPerfil();
    if (!p.mostrar) return [];
    return p.destaque.length ? p.destaque : this.minhas().slice(0, MEDALHAS_NO_MENU).map(perfil);
  });

  async conferir(): Promise<number> {
    const r = await this.post<{ novas: number }>('/minhas/conferir');
    if (r.novas > 0) this.versao.update(v => v + 1);
    return r.novas;
  }

  async uso(tipo: 'TELA' | 'BUSCA' | 'APARENCIA', chave: string | null = null): Promise<number> {
    const r = await this.post<{ novas: number }>('/uso', { tipo, chave }).catch(() => ({ novas: 0 }));
    if (r.novas > 0) this.versao.update(v => v + 1);
    return r.novas;
  }

  async statusCheckIn(): Promise<StatusCheckIn> {
    const s = await this.get<StatusCheckIn>('/checkin');
    this.checkin.set(s);
    return s;
  }

  diasCheckIn(): Promise<string[]> {
    return this.get<string[]>('/checkin/dias');
  }

  async fazerCheckIn(): Promise<StatusCheckIn> {
    const s = await this.post<StatusCheckIn>('/checkin');
    this.checkin.set(s);
    if (s.novas > 0) this.versao.update(v => v + 1);
    return s;
  }

  meuCatalogo(): Promise<Conquista[]> {
    return this.get<Conquista[]>('/minhas/catalogo');
  }

  mural(): Promise<PostMural[]> {
    return this.get<PostMural[]>('/mural');
  }

  catalogo(): Promise<{ insignias: InsigniaComResumo[]; podeAdministrar: boolean }> {
    return this.get('');
  }

  donos(chave: string): Promise<Concessao[]> {
    return this.get(`/${encodeURIComponent(chave)}/donos`);
  }

  buscarUsuarios(termo: string): Promise<{ id: number; nome: string; login: string | null }[]> {
    return firstValueFrom(this.http.get<{ id: number; nome: string; login: string | null }[]>(`${API}/insignias/usuarios`, { params: { termo } }));
  }

  conceder(chave: string, idUsuario: number, motivo: string): Promise<unknown> {
    return this.post(`/${encodeURIComponent(chave)}/concessoes`, { idUsuario, motivo });
  }

  revogar(id: number): Promise<unknown> {
    return firstValueFrom(this.http.delete(`${API}/insignias/concessoes/${id}`));
  }

  ligar(chave: string, ligada: boolean): Promise<unknown> {
    return firstValueFrom(this.http.put(`${API}/insignias/${encodeURIComponent(chave)}/ligada`, { ligada }));
  }

  apurar(): Promise<{ novas: number }> {
    return this.post('/apurar');
  }

  async marcarVistas(): Promise<void> {
    this.minhas.update(l => l.map(m => ({ ...m, nova: false })));
    await this.post('/minhas/vistas').catch(() => {});
  }
}
