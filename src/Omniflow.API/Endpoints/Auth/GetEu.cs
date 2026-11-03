using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Auth.Queries;

namespace Omniflow.API.Endpoints.Auth;

public class GetEu : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        app.MapGet("/auth/eu", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterUsuarioLogadoQuery(usuario.IdUsuario()))))
            .RequireAuthorization()
            .WithTags("Auth")
            .WithSummary("Dados do usuário logado e permissões por filial (monta o menu)");
    }
}
