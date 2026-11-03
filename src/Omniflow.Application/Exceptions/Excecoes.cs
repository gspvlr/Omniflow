namespace Omniflow.Application.Exceptions;

public class RegraNegocioException(string mensagem) : Exception(mensagem);

public class NaoEncontradoException(string mensagem) : Exception(mensagem);

public class AcessoNegadoException(string mensagem) : Exception(mensagem);
