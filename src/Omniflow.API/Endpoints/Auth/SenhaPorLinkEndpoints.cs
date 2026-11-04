using Carter;
using MediatR;
using Omniflow.Application.Auth.Commands;

namespace Omniflow.API.Endpoints.Auth;

public record EsqueciSenhaRequest(string Identificacao);

public record DefinirSenhaRequest(string Token, string NovaSenha);

public class SenhaPorLinkEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/auth").AllowAnonymous().RequireRateLimiting("login").WithTags("Auth");

        grupo.MapPost("/esqueci-senha", async (EsqueciSenhaRequest corpo, ISender sender) =>
        {
            await sender.Send(new EsqueciSenhaCommand(corpo.Identificacao));
            return Results.Accepted();
        })
            .WithSummary("Envia o link de redefinição; responde igual exista ou não o usuário");

        grupo.MapGet("/definir-senha/{token}", async (string token, ISender sender) =>
            Results.Ok(await sender.Send(new ObterLinkSenhaQuery(token))))
            .WithSummary("Valida o link de definição/redefinição de senha");

        grupo.MapPost("/definir-senha", async (DefinirSenhaRequest corpo, HttpContext contexto, ISender sender) =>
        {
            await sender.Send(new DefinirSenhaCommand(corpo.Token, corpo.NovaSenha) { Ip = contexto.Connection.RemoteIpAddress?.ToString() });
            return Results.NoContent();
        })
            .WithSummary("Define a nova senha pelo link (uso único)");
    }
}
