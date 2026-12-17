using Carter;
using MediatR;
using Omniflow.Application.Geral.Queries;

namespace Omniflow.API.Endpoints.Geral;

public class GetSaude : ICarterModule
{
    public void AddRoutes(IEndpointRouteBuilder app)
    {
        app.MapGet("/saude", async (ISender sender) => Results.Ok(await sender.Send(new ObterSaudeQuery())))
            .AllowAnonymous()
            .WithTags("Geral")
            .WithSummary("Confere se a API está no ar e se o banco responde");

        app.MapGet("/saude/vivo", () => Results.Ok(new { status = "ok" }))
            .AllowAnonymous()
            .WithTags("Geral")
            .WithSummary("Confere se o processo da API está no ar");
    }
}
