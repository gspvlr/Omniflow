import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';

export type TipoAviso = 'sucesso' | 'erro' | 'info';
export type ModeloAviso = 'cartao' | 'faixa' | 'ilha';

export interface AcaoAviso {
  rotulo: string;
  executar: () => void;
}

export interface Aviso {
  id: number;
  tipo: TipoAviso;
  titulo: string;
  texto: string;
  duracao: number;
  acao?: AcaoAviso;
  pausado: boolean;
}

const duracoes: Record<TipoAviso, number> = { sucesso: 4000, info: 5000, erro: 8000 };
const titulos: Record<TipoAviso, string> = { sucesso: 'Tudo certo', info: 'Aviso', erro: 'Não foi possível concluir' };
const chaveModelo = 'omniflow.avisos.modelo';

@Injectable({ providedIn: 'root' })
export class AvisosService {
  private proximo = 1;
  private readonly relogios = new Map<number, { fim: number; restante: number; timer?: ReturnType<typeof setTimeout> }>();
  readonly lista = signal<Aviso[]>([]);
  readonly modelo = signal<ModeloAviso>(lerModelo());

  sucesso(texto: string, acao?: AcaoAviso): void {
    this.mostrar('sucesso', texto, acao);
  }

  info(texto: string, acao?: AcaoAviso): void {
    this.mostrar('info', texto, acao);
  }

  erro(erro: unknown, acao?: AcaoAviso): void {
    this.mostrar('erro', mensagemDeErro(erro), acao);
  }

  definirModelo(modelo: ModeloAviso): void {
    this.modelo.set(modelo);
    try {
      localStorage.setItem(chaveModelo, modelo);
    } catch {}
  }

  fechar(id: number): void {
    clearTimeout(this.relogios.get(id)?.timer);
    this.relogios.delete(id);
    this.lista.update(lista => lista.filter(a => a.id !== id));
  }

  executar(aviso: Aviso): void {
    this.fechar(aviso.id);
    aviso.acao?.executar();
  }

  pausar(id: number): void {
    const relogio = this.relogios.get(id);
    if (!relogio?.timer) return;
    clearTimeout(relogio.timer);
    relogio.timer = undefined;
    relogio.restante = Math.max(relogio.fim - Date.now(), 0);
    this.lista.update(lista => lista.map(a => (a.id === id ? { ...a, pausado: true } : a)));
  }

  retomar(id: number): void {
    const relogio = this.relogios.get(id);
    if (!relogio || relogio.timer) return;
    this.agendar(id, relogio.restante);
    this.lista.update(lista => lista.map(a => (a.id === id ? { ...a, pausado: false } : a)));
  }

  private mostrar(tipo: TipoAviso, texto: string, acao?: AcaoAviso): void {
    if (this.lista().some(a => a.texto === texto)) return;
    const aviso: Aviso = { id: this.proximo++, tipo, titulo: titulos[tipo], texto, duracao: duracoes[tipo] + (acao ? 2000 : 0), acao, pausado: false };
    for (const antigo of this.lista().slice(0, -2)) this.fechar(antigo.id);
    this.lista.update(lista => [...lista, aviso]);
    this.agendar(aviso.id, aviso.duracao);
  }

  private agendar(id: number, tempo: number): void {
    this.relogios.set(id, { fim: Date.now() + tempo, restante: tempo, timer: setTimeout(() => this.fechar(id), tempo) });
  }
}

function lerModelo(): ModeloAviso {
  try {
    const salvo = localStorage.getItem(chaveModelo);
    return salvo === 'faixa' || salvo === 'ilha' ? salvo : 'cartao';
  } catch {
    return 'cartao';
  }
}

const porStatus: Record<number, string> = {
  401: 'Sua sessão expirou. Entre de novo.',
  403: 'Você não tem permissão para fazer isso.',
  404: 'Não encontramos o que você procurou. Pode ter sido removido.',
  408: 'O servidor demorou demais para responder. Tente de novo.',
  409: 'Esse registro mudou enquanto você trabalhava. Atualize a tela e tente de novo.',
  413: 'O arquivo é grande demais.',
  429: 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.',
  500: 'Algo deu errado no servidor. Tente de novo em instantes.',
  502: 'O servidor está fora do ar ou reiniciando. Tente de novo em instantes.',
  503: 'O servidor está indisponível no momento. Tente de novo em instantes.',
  504: 'O servidor demorou demais para responder. Tente de novo.',
};

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof HttpErrorResponse) {
    if (erro.status === 0) return 'Sem conexão com o servidor. Confira sua internet ou se a API está no ar.';
    const corpo = typeof erro.error === 'object' ? erro.error : null;
    if (corpo?.erros) return 'Confira os campos destacados.';
    const texto: string = corpo?.detail ?? porStatus[erro.status] ?? (erro.status >= 500 ? porStatus[500] : 'Não foi possível concluir a ação.');
    return erro.status >= 500 && corpo?.codigo ? `${texto} (código ${String(corpo.codigo).slice(0, 8)})` : texto;
  }
  if (erro instanceof Error) {
    if (erro.name === 'TimeoutError') return porStatus[504];
    if (/dynamically imported module|Loading chunk|Importing a module script failed/i.test(erro.message)) {
      return 'O Omniflow foi atualizado. Recarregue a página (F5) para continuar.';
    }
  }
  if (typeof erro === 'string') return erro;
  return 'Não foi possível concluir a ação.';
}

export function errosPorCampo(erro: unknown): Record<string, string> {
  if (!(erro instanceof HttpErrorResponse) || !erro.error?.erros) return {};
  const resultado: Record<string, string> = {};
  for (const [campo, mensagens] of Object.entries<string[]>(erro.error.erros)) {
    const chave = campo
      .replace(/^Dados\./, '')
      .replace(/\[(\d+)\]/g, '.$1')
      .split('.')
      .map(parte => parte.charAt(0).toLowerCase() + parte.slice(1))
      .join('.');
    resultado[chave] = mensagens[0];
  }
  return resultado;
}
