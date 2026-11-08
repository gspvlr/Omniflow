using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Auth.Commands;

namespace Omniflow.API.Endpoints.Auth;

public class PostLogin : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        app.MapPost("/auth/login", async (LoginCommand command, ISender sender, TokenService tokenService) =>
            await sender.Send(command) is { } usuario
                ? Results.Ok(tokenService.Gerar(usuario))
                : Results.Problem(title: "Não autorizado", detail: "Login ou senha inválidos.", statusCode: StatusCodes.Status401Unauthorized))
            .RequireRateLimiting("login")
            .WithTags("Auth")
            .WithSummary("Autentica e devolve o token JWT");
    }
}
