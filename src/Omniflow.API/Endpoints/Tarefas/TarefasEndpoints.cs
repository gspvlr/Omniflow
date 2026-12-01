using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Tarefas;
using Omniflow.Application.Tarefas;

namespace Omniflow.API.Endpoints.Tarefas;

public record ConcluirTarefaRequest(bool Concluida);

public class TarefasEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/tarefas").RequireAuthorization().WithTags("Tarefas");

        grupo.MapGet("/", async (bool? equipe, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarTarefasQuery(usuario.IdUsuario(), equipe ?? false))))
            .WithSummary("Tarefas do usuário ou da equipe (concluídas dos últimos 90 dias)");

        grupo.MapGet("/equipe", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarEquipeQuery(usuario.IdUsuario()))))
            .WithSummary("Pessoas que o usuário gere, direta ou indiretamente");

        grupo.MapPost("/", async (TarefaDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            var id = await sender.Send(new CriarTarefaCommand(dados) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/tarefas/{id}", new { id });
        })
            .WithSummary("Cria a tarefa para o usuário ou para alguém da equipe");

        grupo.MapPut("/{id:long}", async (long id, TarefaDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EditarTarefaCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Edita a tarefa");

        grupo.MapPut("/{id:long}/concluida", async (long id, ConcluirTarefaRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new ConcluirTarefaCommand(id, corpo.Concluida, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Marca a tarefa como feita ou reabre");

        grupo.MapDelete("/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new ExcluirTarefaCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Exclui a tarefa");
    }
}
