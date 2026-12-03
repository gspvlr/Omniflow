using System.Security.Claims;
using Carter;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Insignias;
using Omniflow.Application.Insignias;

namespace Omniflow.API.Endpoints.Insignias;

public class InsigniasEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/insignias").RequireAuthorization().WithTags("Insígnias");

        g.MapGet("", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.Catalogo(u.IdUsuario())))
            .WithSummary("Catálogo das insígnias com quantas pessoas têm cada uma");
        g.MapGet("/minhas", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.Minhas(u.IdUsuario())))
            .WithSummary("Insígnias do usuário logado, uma por insígnia, com o melhor nível");
        g.MapPost("/minhas/vistas", async (ClaimsPrincipal u, InsigniasServico s) => { await s.MarcarVistas(u.IdUsuario()); return Results.NoContent(); })
            .WithSummary("Marca como vistas as insígnias novas do usuário logado");
        g.MapGet("/{chave}/donos", async (string chave, ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.Donos(chave, u.IdUsuario())))
            .WithSummary("Quem possui a insígnia, com nível, período, data e origem");
        g.MapGet("/usuarios", async (string? termo, ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.BuscarUsuarios(termo ?? "", u.IdUsuario())))
            .WithSummary("Busca usuários ativos por nome ou login para conceder uma insígnia");
        g.MapPost("/{chave}/concessoes", async (string chave, ConcederInsigniaRequest r, ClaimsPrincipal u, InsigniasServico s) => { await s.Conceder(chave, r, u.IdUsuario()); return Results.NoContent(); })
            .WithSummary("Concede à mão uma insígnia manual; o motivo fica gravado");
        g.MapDelete("/concessoes/{id:long}", async (long id, ClaimsPrincipal u, InsigniasServico s) => { await s.Revogar(id, u.IdUsuario()); return Results.NoContent(); })
            .WithSummary("Revoga uma insígnia concedida à mão");
        g.MapPut("/{chave}/ligada", async (string chave, LigarInsigniaRequest r, ClaimsPrincipal u, InsigniasServico s) => { await s.Ligar(chave, r.Ligada, u.IdUsuario()); return Results.NoContent(); })
            .WithSummary("Liga ou desliga uma insígnia; quem já ganhou continua com ela");
        g.MapPost("/uso", async (UsoRequest r, ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.Uso(u.IdUsuario(), r)))
            .WithSummary("Registra um uso do sistema (tela, busca, aparência) para as insígnias; no máximo um por tipo, chave e dia");
        g.MapGet("/checkin", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.StatusCheckIn(u.IdUsuario())))
            .WithSummary("Situação do check-in diário: feito hoje, sequência e a semana");
        g.MapGet("/checkin/dias", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.DiasCheckIn(u.IdUsuario())))
            .WithSummary("Dias com check-in nos últimos 400 dias, para o calendário");
        g.MapPost("/checkin", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.CheckIn(u.IdUsuario())))
            .WithSummary("Faz o check-in do dia (das 6h às 20h; fim de semana e feriado valem como bônus)");
        g.MapPost("/minhas/conferir", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.Conferir(u.IdUsuario())))
            .WithSummary("Registra o acesso do dia e confere na hora as insígnias de quem está logado");
        g.MapGet("/usuario/{id:long}", async (long id, ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.DoUsuario(id, u.IdUsuario())))
            .WithSummary("Insígnias conquistadas por um colega, para o cartão de perfil");
        g.MapGet("/mural", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.Mural(u.IdUsuario())))
            .WithSummary("Conquistas dos últimos 30 dias na empresa, para o mural");
        g.MapGet("/minhas/catalogo", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.MeuCatalogo(u.IdUsuario())))
            .WithSummary("Insígnias que o usuário logado pode ganhar, com o que já ganhou e o progresso");
        g.MapPost("/apurar", async (ClaimsPrincipal u, InsigniasServico s) => Results.Ok(await s.Apurar(u.IdUsuario())))
            .WithSummary("Roda agora a apuração automática das insígnias");
    }
}
