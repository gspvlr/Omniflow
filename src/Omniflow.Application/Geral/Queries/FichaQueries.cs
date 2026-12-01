using MediatR;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Interfaces.Geral;

namespace Omniflow.Application.Geral.Queries;

public record FichaUsuarioQuery(long Id) : IRequest<FichaUsuarioDto?>;

public class FichaUsuarioQueryHandler(IGeralRepository repository) : IRequestHandler<FichaUsuarioQuery, FichaUsuarioDto?>
{
    public Task<FichaUsuarioDto?> Handle(FichaUsuarioQuery request, CancellationToken cancellationToken) =>
        repository.FichaUsuarioAsync(request.Id);
}

public record FichaDepartamentoQuery(long Id) : IRequest<FichaDepartamentoDto?>;

public class FichaDepartamentoQueryHandler(IGeralRepository repository) : IRequestHandler<FichaDepartamentoQuery, FichaDepartamentoDto?>
{
    public Task<FichaDepartamentoDto?> Handle(FichaDepartamentoQuery request, CancellationToken cancellationToken) =>
        repository.FichaDepartamentoAsync(request.Id);
}

public record FichaFilialQuery(long Id) : IRequest<FichaFilialDto?>;

public class FichaFilialQueryHandler(IGeralRepository repository) : IRequestHandler<FichaFilialQuery, FichaFilialDto?>
{
    public Task<FichaFilialDto?> Handle(FichaFilialQuery request, CancellationToken cancellationToken) =>
        repository.FichaFilialAsync(request.Id);
}