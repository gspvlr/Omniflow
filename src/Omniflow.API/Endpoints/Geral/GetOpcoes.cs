using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Geral.Queries;

namespace Omniflow.API.Endpoints.Geral;

public class GetOpcoes : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("/geral").RequireAuthorization().WithTags("Geral");

        grupo.MapGet("/departamentos", async (ISender sender) =>
            Results.Ok(await sender.Send(new ListarDepartamentosQuery())))
            .WithSummary("Departamentos ativos");

        grupo.MapGet("/categorias", async (ISender sender) =>
            Results.Ok(await sender.Send(new ListarCategoriasQuery())))
            .WithSummary("Categorias de compra");

        grupo.MapGet("/usuarios", async (ISender sender) =>
            Results.Ok(await sender.Send(new ListarUsuariosQuery())))
            .WithSummary("Usuários ativos com login e cargo (escolha de responsável e de aprovador)");

        grupo.MapGet("/filiais", async (long modulo, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarFiliaisDoModuloQuery(usuario.IdUsuario(), modulo))))
            .WithSummary("Filiais em que o usuário tem o módulo informado");

        grupo.MapGet("/usuarios/{id:long}", async (long id, ISender sender) =>
            await sender.Send(new FichaUsuarioQuery(id)) is { } ficha ? Results.Ok(ficha) : Results.NotFound())
            .WithSummary("Ficha de contato de um usuário");

        grupo.MapGet("/departamentos/{id:long}", async (long id, ISender sender) =>
            await sender.Send(new FichaDepartamentoQuery(id)) is { } ficha ? Results.Ok(ficha) : Results.NotFound())
            .WithSummary("Ficha de um departamento");

        grupo.MapGet("/filiais/{id:long}", async (long id, ISender sender) =>
            await sender.Send(new FichaFilialQuery(id)) is { } ficha ? Results.Ok(ficha) : Results.NotFound())
            .WithSummary("Ficha de uma filial");

        grupo.MapGet("/fornecedores", async (string? busca, ISender sender) =>
            Results.Ok(await sender.Send(new BuscarFornecedoresQuery(busca))))
            .WithSummary("Fornecedores ativos por nome ou CNPJ (até 30)");
    }
}
