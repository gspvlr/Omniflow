using System.Security.Claims;
using Carter;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using Omniflow.API.Infra;
using Omniflow.Application.Chat;
using Omniflow.Application.Dtos.Chat;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Solicitacoes;

namespace Omniflow.API.Endpoints.Chat;

public class ChatEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/chat").RequireAuthorization().WithTags("Chat");

        grupo.MapGet("", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarChatsQuery(usuario.IdUsuario()))))
            .WithSummary("Conversas diretas, grupos e solicitações com mensagens, da mais recente para a mais antiga");

        grupo.MapPost("", async (NovoChatInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            var id = await sender.Send(new CriarChatCommand(usuario.IdUsuario(), corpo.Participantes ?? [], corpo.Nome));
            return Results.Created($"/chat/{id}/conversa", new { id });
        })
            .WithSummary("Abre uma conversa direta (sem nome, com uma pessoa; reaproveita a existente) ou cria um grupo (com nome)");

        grupo.MapGet("/{id:long}/conversa", async (long id, long? depois, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterChatQuery(id, usuario.IdUsuario(), depois ?? 0))))
            .WithSummary("Participantes e mensagens da conversa (depois do id informado)");

        grupo.MapPost("/{id:long}/conversa", async (long id, MensagemInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            var idMensagem = await sender.Send(new EnviarChatCommand(id, corpo.Texto ?? "") { IdUsuario = usuario.IdUsuario(), Mencionados = corpo.Mencionados ?? [] });
            return Results.Created($"/chat/{id}/conversa", new { id = idMensagem });
        })
            .WithSummary("Envia uma mensagem");

        grupo.MapPost("/{id:long}/conversa/anexo", async (long id, IFormFile arquivo, [FromForm] string? texto, [FromForm] string? mencionados, ClaimsPrincipal usuario, ISender sender) =>
        {
            if (arquivo.Length > AnexosConversa.TamanhoMaximo)
                return Results.Problem(title: "Arquivo muito grande", detail: "O anexo pode ter até 20 MB.", statusCode: StatusCodes.Status400BadRequest);
            using var memoria = new MemoryStream();
            await arquivo.CopyToAsync(memoria);
            var idMensagem = await sender.Send(new EnviarChatCommand(id, texto ?? "")
            {
                IdUsuario = usuario.IdUsuario(),
                Mencionados = (mencionados ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries).Select(m => long.TryParse(m, out var n) ? n : 0).Where(n => n > 0).ToList(),
                Anexo = new AnexoDto { Nome = Path.GetFileName(arquivo.FileName), Conteudo = memoria.ToArray() }
            });
            return Results.Created($"/chat/{id}/conversa", new { id = idMensagem });
        })
            .RequireRateLimiting("anexo")
            .DisableAntiforgery()
            .WithSummary("Envia um anexo (documento, foto ou vídeo de até 20 MB) com legenda opcional");

        grupo.MapGet("/{id:long}/conversa/{idMensagem:long}/anexo", async (long id, long idMensagem, ClaimsPrincipal usuario, ISender sender) =>
        {
            var anexo = await sender.Send(new ObterChatAnexoQuery(id, idMensagem, usuario.IdUsuario()));
            return Results.File(anexo.Conteudo, anexo.Tipo, anexo.Nome);
        })
            .WithSummary("Baixa o anexo de uma mensagem");

        grupo.MapPost("/{id:long}/conversa/{idMensagem:long}/reacao", async (long id, long idMensagem, ReacaoInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new ReagirChatCommand(id, idMensagem, usuario.IdUsuario(), corpo.Emoji ?? ""));
            return Results.NoContent();
        })
            .WithSummary("Reage a uma mensagem; repetir a mesma reação remove");

        grupo.MapPost("/{id:long}/conversa/lidas", async (long id, LeituraInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new MarcarChatLidasCommand(id, usuario.IdUsuario(), corpo.AteId));
            return Results.NoContent();
        })
            .WithSummary("Marca as mensagens como lidas até o id informado");
    }
}
