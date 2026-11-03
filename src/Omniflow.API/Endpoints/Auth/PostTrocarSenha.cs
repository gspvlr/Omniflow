using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Auth.Commands;

namespace Omniflow.API.Endpoints.Auth;

public class PostTrocarSenha : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        app.MapPost("/auth/trocar-senha", async (TrocarSenhaCommand command, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(command with { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .RequireAuthorization()
            .WithTags("Auth")
            .WithSummary("Troca a senha do usuário logado");
    }
}
