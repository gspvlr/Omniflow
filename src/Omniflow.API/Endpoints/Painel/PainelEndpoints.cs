using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Painel;

namespace Omniflow.API.Endpoints.Painel;

public class PainelEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        app.MapGet("/painel", async (DateTime? desde, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterPainelQuery(usuario.IdUsuario(), desde))))
            .RequireAuthorization()
            .WithTags("Painel")
            .WithSummary("Solicitações, ordens e orçamentos para o painel de Gestão e Diretoria");
    }
}
