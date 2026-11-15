using System.Security.Claims;
using Carter;
using MediatR;
using Omniflow.API.Infra;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Ordens.Commands;
using Omniflow.Application.Ordens.Queries;

namespace Omniflow.API.Endpoints.Ordens;

public record EmissaoRequest(DateTime? PrevisaoEntrega, string? Observacao);

public class OrdensEndpoints : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        var grupo = app.MapGroup("").RequireAuthorization().WithTags("Ordens de compra");

        grupo.MapPost("/solicitacoes/{id:long}/emitir-oc", async (long id, EmissaoRequest? corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            var criada = await sender.Send(new EmitirOrdemCommand(id, corpo?.PrevisaoEntrega, corpo?.Observacao) { IdUsuario = usuario.IdUsuario() });
            return Results.Created($"/ordens/{criada.Id}", criada);
        })
            .WithSummary("Emite a OC a partir da proposta aprovada");

        grupo.MapGet("/ordens", async (char? situacao, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarOrdensQuery(usuario.IdUsuario(), situacao))))
            .WithSummary("OCs das filiais do usuário e das solicitações dele");

        grupo.MapGet("/ordens/{id:long}", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ObterOrdemQuery(id, usuario.IdUsuario()))))
            .WithSummary("Detalhe da OC com itens e resposta do fornecedor");

        grupo.MapPut("/ordens/{id:long}", async (long id, OrdemDadosInput dados, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new EditarOrdemCommand(id, dados) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Ajusta contato, pagamento, frete, desconto e previsão (total nunca acima do aprovado)");

        grupo.MapPost("/ordens/{id:long}/enviar", async (long id, EnvioOrdemRequest? corpo, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new EnviarOrdemCommand(id, usuario.IdUsuario(), corpo?.Canal ?? CanaisEnvio.Email))))
            .WithSummary("Gera o link mágico e envia ao fornecedor por e-mail, WhatsApp ou entrega manual (reenviar revoga o anterior)");

        grupo.MapGet("/ordens/{id:long}/historico", async (long id, ClaimsPrincipal usuario, ISender sender) =>
            Results.Ok(await sender.Send(new ListarHistoricoOrdemQuery(id, usuario.IdUsuario()))))
            .WithSummary("Histórico de eventos da OC");

        grupo.MapPost("/ordens/{id:long}/aceitar-divergencia", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new AceitarDivergenciaCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Aceita a confirmação com divergência");

        grupo.MapPost("/ordens/{id:long}/receber", async (long id, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new ReceberOrdemCommand(id, usuario.IdUsuario()));
            return Results.NoContent();
        })
            .WithSummary("Registra o recebimento da entrega");

        grupo.MapPost("/ordens/{id:long}/cancelar", async (long id, MotivoRequest corpo, ClaimsPrincipal usuario, ISender sender) =>
        {
            await sender.Send(new CancelarOrdemCommand(id, corpo.Motivo) { IdUsuario = usuario.IdUsuario() });
            return Results.NoContent();
        })
            .WithSummary("Cancela a OC; a solicitação volta para aprovada");
    }
}
