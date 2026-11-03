export interface LoginResposta {
  token: string;
  expiraEm: string;
  nome: string;
  trocarSenha: boolean;
}

export interface Permissao {
  idFilial: number;
  filial: string;
  idModulo: number;
  modulo: string;
  grupo: string;
  ordem: number;
  icone: string | null;
  url: string;
}

export interface UsuarioLogado {
  id: number;
  nome: string;
  email: string;
  login: string;
  trocarSenha: boolean;
  idDepartamento: number | null;
  idFilial: number | null;
  permissoes: Permissao[];
}

export interface Opcao {
  id: number;
  nome: string;
}

export type Prioridade = 'BAIXA' | 'NORMAL' | 'ALTA' | 'URGENTE';

export interface SolicitacaoResumo {
  id: number;
  numero: number;
  titulo: string;
  situacao: string;
  prioridade: Prioridade;
  dataNecessidade: string;
  dataCriacao: string;
  dataEnvio: string | null;
  idFilial: number;
  filial: string;
  idDepartamento: number;
  departamento: string;
  idSolicitante: number;
  solicitante: string;
  idComprador: number | null;
  comprador: string | null;
  quantidadeItens: number;
}

export interface SolicitacaoItem {
  id?: number;
  descricao: string;
  especificacao: string | null;
  quantidade: number;
  unidade: string;
}

export interface Solicitacao extends SolicitacaoResumo {
  justificativa: string | null;
  centroCusto: string | null;
  motivoCancelamento: string | null;
  idCotacaoEscolhida: number | null;
  motivoEscolha: string | null;
  itens: SolicitacaoItem[];
}

export interface SolicitacaoDados {
  titulo: string;
  justificativa: string | null;
  idDepartamento: number;
  idFilial: number;
  centroCusto: string | null;
  prioridade: Prioridade;
  dataNecessidade: string;
  itens: SolicitacaoItem[];
}
