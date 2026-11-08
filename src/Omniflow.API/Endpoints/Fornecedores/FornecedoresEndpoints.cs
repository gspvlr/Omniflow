using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Endpoints.Usuarios;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Fornecedores;
using Omniflow.Application.Fornecedores;

namespace Omniflow.API.Endpoints.Fornecedores;

public class FornecedoresEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/fornecedores").RequireAuthorization().WithTags("Fornecedores");

        grupo.MapGet("/", async (ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarFornecedoresQuery(usuario.IdUsuario()))))
            .WithSummary("Todos os fornecedores (ativos e inativos)");

        grupo.MapGet("/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterFornecedorQuery(id, usuario.IdUsuario()))))
            .WithSummary("Um fornecedor");

        grupo.MapPost("/", async (FornecedorDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            var id = await sender.Send(new CriarFornecedorCommand(dados) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/fornecedores/{id}", new { id });
        })
            .WithSummary("Cria o fornecedor (CPF ou CNPJ válido e único)");

        grupo.MapPut("/{id:long}", async (long id, FornecedorDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EditarFornecedorCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Edita o fornecedor");

        grupo.MapPut("/{id:long}/situacao", async (long id, SituacaoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new AlterarSituacaoFornecedorCommand(id, corpo.Ativo, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Ativa ou inativa; inativo sai da busca de cotação");
    }
}
