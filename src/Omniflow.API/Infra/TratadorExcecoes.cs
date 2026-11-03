using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Omniflow.Application.Exceptions;

namespace Omniflow.API.Infra;

public class TratadorExcecoes(IProblemDetailsService problemDetails) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        var (status, titulo) = exception switch
        {
            ValidationException => (StatusCodes.Status400BadRequest, "Dados inválidos"),
            AcessoNegadoException => (StatusCodes.Status403Forbidden, "Acesso negado"),
            NaoEncontradoException => (StatusCodes.Status404NotFound, "Não encontrado"),
            RegraNegocioException => (StatusCodes.Status422UnprocessableEntity, "Regra de negócio"),
            BadHttpRequestException requisicao => (requisicao.StatusCode, "Requisição inválida"),
            _ => (0, "")
        };

        if (status == 0)
            return false;

        var detalhe = new ProblemDetails { Status = status, Title = titulo };

        if (exception is ValidationException validacao)
            detalhe.Extensions["erros"] = validacao.Errors
                .GroupBy(e => e.PropertyName)
                .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray());
        else if (exception is BadHttpRequestException)
            detalhe.Detail = "Os dados enviados não estão no formato esperado.";
        else
            detalhe.Detail = exception.Message;

        context.Response.StatusCode = status;
        return await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = detalhe,
            Exception = exception
        });
    }
}
