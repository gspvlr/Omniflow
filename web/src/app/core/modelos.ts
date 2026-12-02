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
  menu?: boolean;
  pasta?: string | null;
}

export interface UsuarioLogado {
  id: number;
  nome: string;
  email: string;
  login: string;
  trocarSenha: boolean;
  foto?: string | null;
  idDepartamento: number | null;
  idFilial: number | null;
  permissoes: Permissao[];
  funcoes?: number[];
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
  quantidadePropostas: number;
  valorEscolhido: number | null;
  dataConclusao: string | null;
  dataEtapa: string | null;
  maiorProposta?: number | null;
}

export interface AprovacaoPendente extends SolicitacaoResumo {
  idAprovacao: number;
  valor: number;
  fornecedor: string;
  idAprovador: number;
  aprovador: string;
  comoSuperior: boolean;
  dataEnvioAprovacao: string;
}

export interface AprovacaoGeral extends AprovacaoPendente {
  decisao: 'P' | 'A' | 'R';
  decididoPor: string | null;
  dataDecisao: string | null;
  justificativa: string | null;
}

export interface EtapaAprovacao {
  id: number;
  idSolicitacao: number;
  idCotacao: number;
  nivel: number;
  idAprovador: number;
  aprovador: string;
  idDecididoPor: number | null;
  decididoPor: string | null;
  valor: number;
  valorAlcadaSnapshot: number;
  situacao: 'P' | 'A' | 'R' | 'I';
  justificativa: string | null;
  dataEnvio: string;
  dataDecisao: string | null;
}

export interface SolicitacaoItem {
  id?: number;
  descricao: string;
  especificacao: string | null;
  quantidade: number;
  unidade: string;
  link?: string | null;
  imagem?: string | null;
  idCategoria?: number | null;
  categoria?: string | null;
}

export interface Solicitacao extends SolicitacaoResumo {
  justificativa: string | null;
  centroCusto: string | null;
  motivoCancelamento: string | null;
  idCotacaoEscolhida: number | null;
  motivoEscolha: string | null;
  itens: SolicitacaoItem[];
}

export interface CotacaoItem {
  id: number;
  idSolicitacaoItem: number;
  sequencia: number;
  descricao: string;
  quantidadeSolicitada: number;
  unidade: string;
  disponivel: boolean;
  quantidade: number;
  valorUnitario: number;
  valorDesconto: number;
  valorTotal: number;
  marcaModelo: string | null;
  observacao: string | null;
}

export interface Cotacao {
  id: number;
  idSolicitacao: number;
  idFornecedor: number;
  fornecedor: string;
  condicaoPagamento: string | null;
  formaPagamento: string | null;
  prazoEntregaDias: number | null;
  validade: string | null;
  valorSubtotal: number;
  valorDesconto: number;
  valorFrete: number;
  valorTotal: number;
  observacao: string | null;
  completa: boolean;
  menorValor: boolean;
  itens: CotacaoItem[];
}

export interface AprovadorElegivel {
  idUsuario: number;
  nome: string;
  valorAlcada: number;
}

export interface Mensagem {
  id: number;
  idUsuario: number;
  autor: string;
  texto: string;
  dataCriacao: string;
  minha: boolean;
  mencionados: number[];
  anexoNome: string | null;
  anexoTipo: string | null;
  anexoTamanho: number | null;
}

export interface Reacao {
  idMensagem: number;
  idUsuario: number;
  usuario: string;
  emoji: string;
}

export interface Participante {
  id: number;
  nome: string;
  papel: string;
}

export interface Conversa {
  participantes: Participante[];
  mensagens: Mensagem[];
  reacoes: Reacao[];
}

export interface Historico {
  dataHora: string;
  acao: string;
  usuario: string | null;
  detalhes: string | null;
}

export interface UsuarioResumo {
  id: number;
  nome: string;
  login: string;
  email: string;
  cpf: string | null;
  cargo: string | null;
  idDepartamento: number | null;
  departamento: string | null;
  idFilial: number | null;
  filial: string | null;
  idGestor: number | null;
  gestor: string | null;
  eGestor: boolean;
  ativo: boolean;
  dataAdmissao: string | null;
  ultimoAcesso: string | null;
}

export interface PermissaoUsuario {
  idFilial: number;
  idModulo: number;
}

export interface Usuario extends UsuarioResumo {
  matricula: string | null;
  telefone: string | null;
  celular: string | null;
  idSupervisor: number | null;
  supervisor: string | null;
  dataCriacao: string;
  permissoes: PermissaoUsuario[];
}

export interface UsuarioDados {
  nome: string;
  cpf: string;
  email: string;
  login: string;
  matricula: string | null;
  telefone: string | null;
  celular: string | null;
  cargo: string | null;
  dataAdmissao: string | null;
  idDepartamento: number;
  idFilial: number;
  idGestor: number | null;
  idSupervisor: number | null;
  eGestor: boolean;
  permissoes: PermissaoUsuario[];
}

export interface ApoioUsuarios {
  filiais: Opcao[];
  departamentos: Opcao[];
  modulos: { id: number; descricao: string; grupo: string }[];
  gestores: Opcao[];
  cargos: string[];
}

export interface Departamento {
  id: number;
  nome: string;
  sigla: string | null;
  centroCusto: string | null;
  idResponsavel: number | null;
  responsavel: string | null;
  orcamentoMensal: number | null;
  pessoas: number;
  ativo: boolean;
  dataCriacao: string;
}

export interface DepartamentoDados {
  nome: string;
  sigla: string | null;
  centroCusto: string | null;
  idResponsavel: number | null;
  orcamentoMensal: number | null;
}

export interface Endereco {
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
}

export interface FilialDados extends Endereco {
  nome: string;
  razaoSocial: string;
  cnpj: string;
  inscricaoEstadual: string | null;
  telefone: string | null;
  emailNf: string | null;
  endereco: string | null;
  instrucoesEntrega: string | null;
  orcamentoMensal?: number | null;
}

export interface Filial extends FilialDados {
  id: number;
  ativo: boolean;
  dataCriacao: string;
}

export interface FornecedorDados extends Endereco {
  razaoSocial: string;
  nomeFantasia: string | null;
  documento: string;
  inscricaoEstadual: string | null;
  email: string | null;
  telefone: string | null;
  contato: string | null;
  categoria: string | null;
  condicaoPagamento: string | null;
  prazoEntregaDias: number | null;
  observacoes: string | null;
}

export interface Fornecedor extends FornecedorDados {
  id: number;
  ativo: boolean;
  dataCriacao: string;
}

export interface PessoaOpcao {
  id: number;
  nome: string;
  login: string;
  cargo: string | null;
}

export interface Alcada {
  id: number;
  idUsuario: number;
  usuario: string;
  login: string | null;
  cargo: string | null;
  idDepartamento: number;
  departamento: string;
  idFilial: number;
  filial: string;
  valor: number;
  ativo: boolean;
  dataCriacao: string;
  dataEdicao: string | null;
}

export interface AlcadaDados {
  idUsuario: number;
  idDepartamento: number;
  idFilial: number;
  valor: number;
}

export interface ApoioAlcadas {
  usuarios: Opcao[];
  departamentos: Opcao[];
  filiais: Opcao[];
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
