using System.Diagnostics;
using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using Omniflow.Application.Exceptions;

namespace Omniflow.API.Infra;

public class TratadorExcecoes(IProblemDetailsService problemDetails, ILogger<TratadorExcecoes> logger) : IExceptionHandler
{
    private static readonly Dictionary<string, string> Duplicados = new()
    {
        ["uk_ger_usuario_login"] = "Já existe um usuário com esse login.",
        ["uk_ger_usuario_email"] = "Já existe um usuário com esse e-mail.",
        ["uk_ger_usuario_cpf"] = "Já existe um usuário com esse CPF.",
        ["uk_ger_departamento_nome"] = "Já existe um departamento com esse nome.",
        ["cmp_fornecedor_documento_key"] = "Já existe um fornecedor com esse CNPJ/CPF.",
        ["ger_filial_cnpj_key"] = "Já existe uma filial com esse CNPJ.",
        ["cmp_alcada_id_usuario_id_departamento_id_filial_key"] = "Esse usuário já tem alçada para esse departamento e filial.",
        ["cmp_cotacao_id_solicitacao_id_fornecedor_key"] = "Esse fornecedor já tem proposta nesta solicitação."
    };

    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is OperationCanceledException && context.RequestAborted.IsCancellationRequested)
        {
            context.Response.StatusCode = 499;
            return true;
        }

        var codigo = Activity.Current?.TraceId.ToString() ?? context.TraceIdentifier;
        var (status, titulo, detalhe) = Classificar(exception);

        if (status >= 500)
            logger.LogError(exception, "Erro {Status} em {Metodo} {Caminho} (código {Codigo})", status, context.Request.Method, context.Request.Path, codigo);
        else if (exception is PostgresException)
            logger.LogWarning(exception, "Restrição do banco em {Metodo} {Caminho} (código {Codigo})", context.Request.Method, context.Request.Path, codigo);

        var problema = new ProblemDetails { Status = status, Title = titulo, Detail = detalhe };
        problema.Extensions["codigo"] = codigo;

        if (exception is ValidationException validacao)
            problema.Extensions["erros"] = validacao.Errors
                .GroupBy(e => e.PropertyName)
                .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray());

        context.Response.StatusCode = status;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = problema,
            Exception = exception
        });
    }

    public static (int Status, string Titulo, string? Detalhe) Classificar(Exception exception) => exception switch
    {
        ValidationException => (StatusCodes.Status400BadRequest, "Dados inválidos", "Confira os campos destacados."),
        AcessoNegadoException e => (StatusCodes.Status403Forbidden, "Acesso negado", e.Message),
        NaoEncontradoException e => (StatusCodes.Status404NotFound, "Não encontrado", e.Message),
        RegraNegocioException e => (StatusCodes.Status422UnprocessableEntity, "Regra de negócio", e.Message),
        BadHttpRequestException e => (e.StatusCode, "Requisição inválida", "Os dados enviados não estão no formato esperado."),
        PostgresException pg => ClassificarBanco(pg),
        NpgsqlException or TimeoutException => (StatusCodes.Status503ServiceUnavailable, "Banco indisponível",
            "Não foi possível falar com o banco de dados agora. Tente de novo em instantes."),
        _ => (StatusCodes.Status500InternalServerError, "Erro inesperado",
            "Algo deu errado do nosso lado. Se continuar, informe o código ao suporte.")
    };

    private static (int, string, string?) ClassificarBanco(PostgresException pg) => pg.SqlState switch
    {
        PostgresErrorCodes.UniqueViolation => (StatusCodes.Status409Conflict, "Registro duplicado",
            Duplicados.GetValueOrDefault(pg.ConstraintName ?? "", "Já existe um registro com esses dados.")),
        PostgresErrorCodes.ForeignKeyViolation => (StatusCodes.Status409Conflict, "Registro vinculado",
            pg.Detail?.Contains("is still referenced") == true
                ? "Esse registro está em uso por outros cadastros e não pode ser removido."
                : "Um dos itens escolhidos não existe mais. Atualize a tela e tente de novo."),
        PostgresErrorCodes.CheckViolation => (StatusCodes.Status422UnprocessableEntity, "Dados fora da regra",
            pg.ConstraintName == "ck_cmp_ordem_valor"
                ? "O valor da ordem não pode passar do valor aprovado."
                : "Algum valor está fora do permitido. Confira os campos e tente de novo."),
        PostgresErrorCodes.NotNullViolation => (StatusCodes.Status400BadRequest, "Dados incompletos",
            "Falta preencher um campo obrigatório."),
        PostgresErrorCodes.StringDataRightTruncation or PostgresErrorCodes.NumericValueOutOfRange => (StatusCodes.Status400BadRequest,
            "Valor muito grande", "Algum texto ou número passou do tamanho permitido."),
        PostgresErrorCodes.SerializationFailure or PostgresErrorCodes.DeadlockDetected or PostgresErrorCodes.LockNotAvailable => (StatusCodes.Status409Conflict,
            "Conflito", "Outra pessoa mexeu neste registro ao mesmo tempo. Atualize a tela e tente de novo."),
        PostgresErrorCodes.QueryCanceled => (StatusCodes.Status503ServiceUnavailable, "Banco lento",
            "O banco demorou demais para responder. Tente de novo em instantes."),
        PostgresErrorCodes.TooManyConnections or PostgresErrorCodes.CannotConnectNow or PostgresErrorCodes.AdminShutdown => (StatusCodes.Status503ServiceUnavailable,
            "Banco indisponível", "Não foi possível falar com o banco de dados agora. Tente de novo em instantes."),
        _ => (StatusCodes.Status500InternalServerError, "Erro no banco de dados",
            "O banco recusou a operação. Se continuar, informe o código ao suporte.")
    };
}
