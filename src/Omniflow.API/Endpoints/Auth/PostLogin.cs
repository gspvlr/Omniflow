using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Auth.Commands;

namespace Omniflow.API.Endpoints.Auth;

public class PostLogin : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        app.MapPost("/auth/login", async (LoginCommand command, HttpContext contexto, ISender sender, TokenService tokenService) =>
            await sender.Send(command with { Ip = contexto.Connection.RemoteIpAddress?.ToString() ?? "" }) is { } usuario
                ? Results.Ok(tokenService.Gerar(usuario))
                : Results.Problem(title: "Não autorizado", detail: "Login ou senha inválidos.", statusCode: StatusCodes.Status401Unauthorized))
            .AllowAnonymous()
            .RequireRateLimiting("login")
            .WithTags("Auth")
            .WithSummary("Autentica e devolve o token JWT");

        app.MapPost("/auth/sair", async (ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new SairCommand(usuario.IdUsuario()));
            return Results.NoContent();
        })
            .RequireAuthorization()
            .WithTags("Auth")
            .WithSummary("Encerra a sessão no servidor invalidando tokens anteriores");
    }
}
