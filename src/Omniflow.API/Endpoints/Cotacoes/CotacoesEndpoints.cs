using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Cotacoes.Commands;
using Omniflow.Application.Cotacoes.Queries;
using Omniflow.Application.Dtos.Cotacoes;

namespace Omniflow.API.Endpoints.Cotacoes;

public class CotacoesEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("").RequireAuthorization().WithTags("Cotações");

        grupo.MapGet("/cotacoes/fila", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarFilaCotacaoQuery(usuario.IdUsuario()))))
            .WithSummary("Fila do comprador: aguardando cotação nas filiais dele e as que ele assumiu");

        grupo.MapGet("/cotacoes/compradores", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarCompradoresQuery(usuario.IdUsuario()))))
            .WithSummary("Compradores das filiais em que você cota");

        grupo.MapPost("/cotacoes/redistribuir", async (RedistribuirCotacoesCommand corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(corpo with { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Passa solicitações da fila ou em cotação para outro comprador");

        grupo.MapPost("/solicitacoes/{id:long}/assumir", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new AssumirSolicitacaoCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Comprador assume a solicitação para cotar");

        grupo.MapPost("/solicitacoes/{id:long}/devolver", async (long id, MotivoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new DevolverSolicitacaoCommand(id, corpo.Motivo) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Comprador devolve a solicitação para a fila");

        grupo.MapGet("/solicitacoes/{id:long}/cotacoes", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarCotacoesQuery(id, usuario.IdUsuario()))))
            .WithSummary("Propostas da solicitação, da menor para a maior, para comparação");

        grupo.MapPost("/solicitacoes/{id:long}/cotacoes", async (long id, CotacaoDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            var criada = await sender.Send(new CriarCotacaoCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/cotacoes/{criada.Id}", criada);
        })
            .WithSummary("Inclui a proposta de um fornecedor (totais calculados no servidor)");

        grupo.MapPut("/cotacoes/{idCotacao:long}", async (long idCotacao, CotacaoDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new EditarCotacaoCommand(idCotacao, dados) { IdUsuario = usuario.IdUsuario() })))
            .WithSummary("Edita a proposta");

        grupo.MapDelete("/cotacoes/{idCotacao:long}", async (long idCotacao, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new ExcluirCotacaoCommand(idCotacao, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Exclui a proposta");

        grupo.MapPost("/solicitacoes/{id:long}/enviar-propostas", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EnviarPropostasCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Envia as propostas para o solicitante escolher");
    }
}
