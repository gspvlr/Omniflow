using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Aprovacoes.Commands;
using Omniflow.Application.Aprovacoes.Queries;

namespace Omniflow.API.Endpoints.Aprovacoes;

public record EscolhaRequest(long IdCotacao, long IdAprovador, string? Motivo);

public record DecisaoRequest(string? Justificativa);

public class AprovacoesEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("").RequireAuthorization().WithTags("Aprovações");

        grupo.MapGet("/solicitacoes/{id:long}/aprovadores-elegiveis", async (long id, long idCotacao, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarAprovadoresElegiveisQuery(id, idCotacao, usuario.IdUsuario()))))
            .WithSummary("Aprovadores com alçada para o departamento, filial e valor da proposta (menor teto primeiro)");

        grupo.MapPost("/solicitacoes/{id:long}/escolher", async (long id, EscolhaRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EscolherPropostaCommand(id, corpo.IdCotacao, corpo.IdAprovador, corpo.Motivo) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Solicitante escolhe a proposta e o aprovador; vai para aprovação");

        grupo.MapGet("/aprovacoes/pendentes", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarAprovacoesPendentesQuery(usuario.IdUsuario()))))
            .WithSummary("Aprovações do usuário e as que ele pode decidir como superior");

        grupo.MapGet("/aprovacoes/geral", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarAprovacoesGeralQuery(usuario.IdUsuario()))))
            .WithSummary("Todas as aprovações das filiais em que o usuário tem a visão geral");

        grupo.MapPost("/solicitacoes/{id:long}/aprovar", async (long id, DecisaoRequest? corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new DecidirAprovacaoCommand(id, true, corpo?.Justificativa) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Aprova (aprovador designado ou superior com alçada)");

        grupo.MapPost("/solicitacoes/{id:long}/reprovar", async (long id, DecisaoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new DecidirAprovacaoCommand(id, false, corpo.Justificativa) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Reprova com justificativa");

        grupo.MapPost("/solicitacoes/{id:long}/puxar-de-volta", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new PuxarDeVoltaCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Solicitante retira da aprovação para trocar proposta ou aprovador");

        grupo.MapPost("/solicitacoes/{id:long}/reabrir", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new ReabrirEscolhaCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Solicitante reabre a escolha depois de uma reprovação");

        grupo.MapGet("/solicitacoes/{id:long}/aprovacoes", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarRotaAprovacaoQuery(id, usuario.IdUsuario()))))
            .WithSummary("Rota de aprovação (todos os envios)");

        grupo.MapGet("/solicitacoes/{id:long}/historico", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarHistoricoQuery(id, usuario.IdUsuario()))))
            .WithSummary("Linha do tempo da solicitação");
    }
}
