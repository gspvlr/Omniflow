using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Notificacoes;

namespace Omniflow.API.Endpoints.Notificacoes;

public class NotificacoesEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/notificacoes").RequireAuthorization().WithTags("Notificações");

        grupo.MapGet("", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarNotificacoesQuery(usuario.IdUsuario()))))
            .WithSummary("Notificações de quem está logado, pendentes primeiro");

        grupo.MapPost("/{id:long}/lida", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new MarcarNotificacaoLidaCommand(usuario.IdUsuario(), id));
            return Results.NoContent();
        }).WithSummary("Marca uma notificação como lida");

        grupo.MapPost("/lidas", async (ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new MarcarNotificacaoLidaCommand(usuario.IdUsuario(), null));
            return Results.NoContent();
        }).WithSummary("Marca todas as notificações como lidas");
    }
}
