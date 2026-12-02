using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Organograma;

namespace Omniflow.API.Endpoints.Organograma;

public class OrganogramaEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        app.MapGet("/organograma", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterOrganogramaQuery(usuario.IdUsuario()))))
            .RequireAuthorization()
            .WithTags("Organograma")
            .WithSummary("Pessoas ativas com o superior imediato e, para quem cuida de alçadas, os limites de cada uma");
    }
}
