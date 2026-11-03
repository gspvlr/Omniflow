using MediatR;
using Omniflow.Application.Interfaces.Geral;

namespace Omniflow.Application.Geral.Queries;

public record ObterSaudeQuery : IRequest<SaudeDto>;

public record SaudeDto(string Api, string Banco, int Tabelas);

public class ObterSaudeQueryHandler(IGeralRepository repository) : IRequestHandler<ObterSaudeQuery, SaudeDto>
{
    public async Task<SaudeDto> Handle(ObterSaudeQuery request, CancellationToken cancellationToken)
    {
        var tabelas = await repository.ContarTabelasAsync();
        return new SaudeDto("ok", "ok", tabelas);
    }
}
