using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Usuarios;
using Omniflow.Application.Usuarios;

namespace Omniflow.API.Endpoints.Usuarios;

public record SituacaoRequest(bool Ativo);

public class UsuariosEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/usuarios").RequireAuthorization().WithTags("Usuários");

        grupo.MapGet("/", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarUsuariosQuery(usuario.IdUsuario()))))
            .WithSummary("Todos os usuários (ativos e inativos)");

        grupo.MapGet("/apoio", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterApoioUsuariosQuery(usuario.IdUsuario()))))
            .WithSummary("Filiais, departamentos, módulos, gestores e cargos para o cadastro");

        grupo.MapGet("/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterUsuarioQuery(id, usuario.IdUsuario()))))
            .WithSummary("Cadastro completo com permissões");

        grupo.MapPost("/", async (UsuarioDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            var criado = await sender.Send(new CriarUsuarioCommand(dados) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/usuarios/{criado.Id}", criado);
        })
            .WithSummary("Cria o usuário e envia o link para ele definir a senha");

        grupo.MapPut("/{id:long}", async (long id, UsuarioDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EditarUsuarioCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Edita dados, hierarquia e permissões");

        grupo.MapPut("/{id:long}/situacao", async (long id, SituacaoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new AlterarSituacaoUsuarioCommand(id, corpo.Ativo, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Ativa ou inativa (não há exclusão física, para preservar o histórico)");

        grupo.MapPost("/{id:long}/reenviar-acesso", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ReenviarConviteCommand(id, usuario.IdUsuario()))))
            .WithSummary("Reenvia o link de definição (nunca acessou) ou redefinição de senha");
    }
}
