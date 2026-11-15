using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Solicitacoes.Commands;
using Omniflow.Application.Solicitacoes.Queries;

namespace Omniflow.API.Endpoints.Solicitacoes;

public class SolicitacoesEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/solicitacoes").RequireAuthorization().WithTags("Solicitações");

        grupo.MapGet("/", async (char? situacao, bool? todas, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarMinhasSolicitacoesQuery(usuario.IdUsuario(), situacao, todas ?? false))))
            .WithSummary("Minhas solicitações ou, com todas=true, todas que o usuário pode ver");

        grupo.MapGet("/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterSolicitacaoQuery(id, usuario.IdUsuario()))))
            .WithSummary("Detalhe da solicitação com itens");

        grupo.MapPost("/", async (SolicitacaoDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            var criada = await sender.Send(new CriarSolicitacaoCommand(dados) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/solicitacoes/{criada.Id}", criada);
        })
            .WithSummary("Cria a solicitação em rascunho");

        grupo.MapPut("/{id:long}", async (long id, SolicitacaoDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EditarSolicitacaoCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Edita a solicitação (só em rascunho)");

        grupo.MapPost("/{id:long}/enviar", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EnviarSolicitacaoCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Envia para a fila de cotação da filial");

        grupo.MapPost("/{id:long}/cancelar", async (long id, MotivoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new CancelarSolicitacaoCommand(id, corpo.Motivo) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Cancela a solicitação (antes da aprovação)");

        grupo.MapPost("/{id:long}/pedir-cotacoes", async (long id, MotivoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new PedirCotacoesCommand(id, corpo.Motivo) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Devolve ao comprador pedindo mais propostas");
    }
}
