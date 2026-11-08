using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Endpoints.Usuarios;
using Omniflow.API.Infra;
using Omniflow.Application.Departamentos;
using Omniflow.Application.Dtos.Departamentos;

namespace Omniflow.API.Endpoints.Departamentos;

public class DepartamentosEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/departamentos").RequireAuthorization().WithTags("Departamentos");

        grupo.MapGet("/", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarDepartamentosQuery(usuario.IdUsuario()))))
            .WithSummary("Todos os departamentos (ativos e inativos)");

        grupo.MapGet("/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterDepartamentoQuery(id, usuario.IdUsuario()))))
            .WithSummary("Um departamento");

        grupo.MapPost("/", async (DepartamentoDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            var id = await sender.Send(new CriarDepartamentoCommand(dados) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/departamentos/{id}", new { id });
        })
            .WithSummary("Cria o departamento");

        grupo.MapPut("/{id:long}", async (long id, DepartamentoDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EditarDepartamentoCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Edita o departamento (nome, sigla, centro de custo, responsável e orçamento)");

        grupo.MapPut("/{id:long}/situacao", async (long id, SituacaoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new AlterarSituacaoDepartamentoCommand(id, corpo.Ativo, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Ativa ou inativa (não há exclusão física, para preservar o histórico)");
    }
}
