using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Preferencias;
using Omniflow.Application.Preferencias;

namespace Omniflow.API.Endpoints.Preferencias;

public class PreferenciasEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/preferencias").RequireAuthorization().WithTags("Preferências");

        grupo.MapGet("/{chave}", async (string chave, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(new { valor = await sender.Send(new ObterPreferenciaQuery(usuario.IdUsuario(), chave)) }))
            .WithSummary("Preferência de tela do usuário logado (valor null quando não existe)");

        grupo.MapPut("/{chave}", async (string chave, PreferenciaInput corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new SalvarPreferenciaCommand(usuario.IdUsuario(), chave, corpo.Valor));
            return Results.NoContent();
        })
            .WithSummary("Grava a preferência do usuário logado; valor null ou vazio apaga");
    }
}
