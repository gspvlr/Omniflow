using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Endpoints.Usuarios;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Filiais;
using Omniflow.Application.Filiais;

namespace Omniflow.API.Endpoints.Filiais;

public class FiliaisEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/filiais").RequireAuthorization().WithTags("Filiais");

        grupo.MapGet("/", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarFiliaisQuery(usuario.IdUsuario()))))
            .WithSummary("Todas as filiais (ativas e inativas)");

        grupo.MapGet("/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterFilialQuery(id, usuario.IdUsuario()))))
            .WithSummary("Uma filial");

        grupo.MapPost("/", async (FilialDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            var id = await sender.Send(new CriarFilialCommand(dados) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/filiais/{id}", new { id });
        })
            .WithSummary("Cria a filial (CNPJ válido e único)");

        grupo.MapPut("/{id:long}", async (long id, FilialDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EditarFilialCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Edita a filial");

        grupo.MapPut("/{id:long}/situacao", async (long id, SituacaoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new AlterarSituacaoFilialCommand(id, corpo.Ativo, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Ativa ou inativa (não há exclusão física, para preservar o histórico)");
    }
}
