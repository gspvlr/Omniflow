using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Inicio;

namespace Omniflow.API.Endpoints.Inicio;

public class InicioEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/inicio").RequireAuthorization().WithTags("Início");

        grupo.MapGet("/favoritos", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarFavoritosQuery(usuario.IdUsuario()))))
            .WithSummary("Atalhos fixados pelo usuário (até 5)");

        grupo.MapPost("/favoritos/{idModulo:long}", async (long idModulo, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(new { favorito = await sender.Send(new AlternarFavoritoCommand(usuario.IdUsuario(), idModulo)) }))
            .WithSummary("Fixa ou tira o atalho da tela");

        grupo.MapGet("/pendencias", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarPendenciasQuery(usuario.IdUsuario()))))
            .WithSummary("O que espera o usuário hoje");

        grupo.MapGet("/orcamentos", async (ISender sender) => Results.Ok(await sender.Send(new ListarOrcamentosQuery())))
            .WithSummary("Orçamento mensal por departamento para os gráficos do Início");
    }
}
