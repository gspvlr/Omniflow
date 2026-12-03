using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Insignias;

namespace Omniflow.API.Endpoints.Insignias;

public class InsigniasEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        app.MapGet("/insignias/minhas", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarMinhasInsigniasQuery(usuario.IdUsuario()))))
            .RequireAuthorization()
            .WithTags("Insígnias")
            .WithSummary("Apura as regras para quem está logado, concede o que for devido e devolve o catálogo com o progresso");

        app.MapPost("/insignias/minhas/vistas", async (ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new MarcarInsigniasVistasCommand(usuario.IdUsuario()));
            return Results.NoContent();
        })
            .RequireAuthorization()
            .WithTags("Insígnias")
            .WithSummary("Marca as insígnias novas como vistas");
    }
}
