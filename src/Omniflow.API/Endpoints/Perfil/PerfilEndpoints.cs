using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Perfil;

namespace Omniflow.API.Endpoints.Perfil;

public class PerfilEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/perfil").RequireAuthorization().WithTags("Perfil");

        grupo.MapGet("/", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterPerfilQuery(usuario.IdUsuario()))))
            .WithSummary("Dados do usuário logado, com os nomes de departamento, filial e gestor");

        grupo.MapPut("/contato", async (AlterarContatoCommand command, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(command with { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Troca telefone e celular do usuário logado");

        grupo.MapPut("/foto", async (AlterarFotoCommand command, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(command with { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Troca a foto (data URL JPEG, PNG ou WebP, até 400 mil caracteres); null remove");
    }
}
