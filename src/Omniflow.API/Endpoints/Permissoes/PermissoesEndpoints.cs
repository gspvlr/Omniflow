using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Permissoes;
using Omniflow.Application.Permissoes;

namespace Omniflow.API.Endpoints.Permissoes;

public class PermissoesEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/permissoes").RequireAuthorization().WithTags("Permissões");

        grupo.MapGet("/catalogo", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterCatalogoPermissoesQuery(usuario.IdUsuario()))))
            .WithSummary("Telas, funções e filiais que podem ser liberadas");

        grupo.MapGet("/funcoes", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarFuncoesDeTodosQuery(usuario.IdUsuario()))))
            .WithSummary("Quem exerce cada função");

        grupo.MapGet("/usuarios/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterPermissoesUsuarioQuery(id, usuario.IdUsuario()))))
            .WithSummary("Telas por filial e funções de um usuário");

        grupo.MapPut("/usuarios/{id:long}", async (long id, PermissoesUsuarioDto corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new SalvarPermissoesCommand(id, corpo) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Substitui as permissões do usuário");

        grupo.MapPost("/copiar", async (CopiarPermissoesInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new CopiarPermissoesCommand(corpo) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Copia as permissões de um usuário para outros (igualar ou somar)");

        grupo.MapPost("/massa", async (PermissoesEmMassaInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new PermissoesEmMassaCommand(corpo) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Libera ou retira telas e funções de vários usuários de uma vez");
    }
}
