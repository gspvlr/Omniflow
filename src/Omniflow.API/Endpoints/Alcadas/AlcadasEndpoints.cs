using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Endpoints.Usuarios;
using Omniflow.API.Infra;
using Omniflow.Application.Alcadas;
using Omniflow.Application.Dtos.Alcadas;

namespace Omniflow.API.Endpoints.Alcadas;

public class AlcadasEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/alcadas").RequireAuthorization().WithTags("Alçadas");

        grupo.MapGet("/", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarAlcadasQuery(usuario.IdUsuario()))))
            .WithSummary("Todas as alçadas (ativas e inativas) com os nomes de usuário, departamento e filial");

        grupo.MapGet("/apoio", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterApoioAlcadasQuery(usuario.IdUsuario()))))
            .WithSummary("Usuários, departamentos e filiais ativos para o cadastro");

        grupo.MapGet("/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterAlcadaQuery(id, usuario.IdUsuario()))))
            .WithSummary("Uma alçada");

        grupo.MapPost("/", async (AlcadaDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            var id = await sender.Send(new CriarAlcadaCommand(dados) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/alcadas/{id}", new { id });
        })
            .WithSummary("Cria a alçada (uma por usuário, departamento e filial)");

        grupo.MapPost("/lote", async (AlcadaLoteInput dados, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new CriarAlcadasEmLoteCommand(dados) { IdUsuario = usuario.IdUsuario() })))
            .WithSummary($"Mesma alçada em várias combinações de departamento e filial (até {RegrasAlcada.MaximoPorLote}); a existente só muda com substituir");

        grupo.MapPut("/{id:long}", async (long id, AlcadaValorInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EditarAlcadaCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Altera só o valor; vale na hora para elegíveis e aprovações pendentes");

        grupo.MapPut("/{id:long}/situacao", async (long id, SituacaoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new AlterarSituacaoAlcadaCommand(id, corpo.Ativo, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Ativa ou inativa; inativa deixa de valer na hora");

        grupo.MapDelete("/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new ExcluirAlcadaCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Exclui a alçada; aprovações já feitas mantêm o valor que estava valendo");
    }
}
