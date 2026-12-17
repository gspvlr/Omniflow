using System.Security.Claims;
using Carter;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Solicitacoes;

namespace Omniflow.API.Endpoints.Solicitacoes;

public class ConversaEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/solicitacoes").RequireAuthorization().WithTags("Conversa");

        grupo.MapGet("/conversas/nao-lidas", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarNaoLidasQuery(usuario.IdUsuario()))))
            .WithSummary("Mensagens não lidas por solicitação em que o usuário está envolvido");

        grupo.MapGet("/{id:long}/conversa", async (long id, long? depois, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterConversaQuery(id, usuario.IdUsuario(), depois ?? 0))))
            .WithSummary("Participantes e mensagens da conversa (depois do id informado)");

        grupo.MapPost("/{id:long}/conversa", async (long id, MensagemInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            var idMensagem = await sender.Send(new EnviarMensagemCommand(id, corpo.Texto ?? "") { IdUsuario = usuario.IdUsuario(), Mencionados = corpo.Mencionados ?? [] });
            return Results.Created($"/solicitacoes/{id}/conversa", new { id = idMensagem });
        })
            .WithSummary("Envia uma mensagem na conversa da solicitação");

        grupo.MapPost("/{id:long}/conversa/anexo", async (long id, IFormFile arquivo, [FromForm] string? texto, [FromForm] string? mencionados, ClaimsPrincipal usuario, ISender sender) =>
        {
            if (arquivo.Length > AnexosConversa.TamanhoMaximo)
                return Results.Problem(title: "Arquivo muito grande", detail: "O anexo pode ter até 20 MB.", statusCode: StatusCodes.Status400BadRequest);
            using var memoria = new MemoryStream();
            await arquivo.CopyToAsync(memoria);
            var idMensagem = await sender.Send(new EnviarMensagemCommand(id, texto ?? "")
            {
                IdUsuario = usuario.IdUsuario(),
                Mencionados = (mencionados ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries).Select(m => long.TryParse(m, out var n) ? n : 0).Where(n => n > 0).ToList(),
                Anexo = new AnexoDto { Nome = Path.GetFileName(arquivo.FileName), Conteudo = memoria.ToArray() }
            });
            return Results.Created($"/solicitacoes/{id}/conversa", new { id = idMensagem });
        })
            .RequireRateLimiting("anexo")
            .DisableAntiforgery()
            .WithSummary("Envia um anexo (documento, foto ou vídeo de até 20 MB) com legenda opcional");

        grupo.MapGet("/{id:long}/conversa/{idMensagem:long}/anexo", async (long id, long idMensagem, ClaimsPrincipal usuario, ISender sender) =>
        {
            var anexo = await sender.Send(new ObterAnexoQuery(id, idMensagem, usuario.IdUsuario()));
            return Results.File(anexo.Conteudo, anexo.Tipo, anexo.Nome);
        })
            .WithSummary("Baixa o anexo de uma mensagem");

        grupo.MapPost("/{id:long}/conversa/{idMensagem:long}/reacao", async (long id, long idMensagem, ReacaoInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new ReagirMensagemCommand(id, idMensagem, usuario.IdUsuario(), corpo.Emoji ?? ""));
            return Results.NoContent();
        })
            .WithSummary("Reage a uma mensagem; repetir a mesma reação remove");

        grupo.MapPost("/{id:long}/conversa/lidas", async (long id, LeituraInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new MarcarLidasCommand(id, usuario.IdUsuario(), corpo.AteId));
            return Results.NoContent();
        })
            .WithSummary("Marca as mensagens como lidas até o id informado");
    }
}
