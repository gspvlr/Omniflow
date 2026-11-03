using Carter;
using MediatR;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Fornecedor;

namespace Omniflow.API.Endpoints.Fornecedor;

public class PortalFornecedorEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/publico/oc").AllowAnonymous().RequireRateLimiting("publico").WithTags("Portal do fornecedor");

        grupo.MapGet("/{token}", async (string token, ISender sender) =>
            Results.Ok(await sender.Send(new ObterOrdemPublicaQuery(token))))
            .WithSummary("OC vista pelo fornecedor através do link mágico");

        grupo.MapPost("/{token}/resposta", async (string token, RespostaFornecedorInput resposta, HttpContext contexto, ISender sender) =>
        {
            var situacao = await sender.Send(new ResponderOrdemCommand(token, resposta)
            {
                Ip = contexto.Connection.RemoteIpAddress?.ToString()
            });
            return Results.Ok(new { situacao });
        })
            .WithSummary("Fornecedor confirma itens, quantidades e prazos, ou recusa a OC");
    }
}
