using MediatR;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Interfaces.Geral;

namespace Omniflow.Application.Geral.Queries;

public record ListarDepartamentosQuery : IRequest<IEnumerable<OpcaoDto>>;

public class ListarDepartamentosQueryHandler(IGeralRepository repository) : IRequestHandler<ListarDepartamentosQuery, IEnumerable<OpcaoDto>>
{
    public Task<IEnumerable<OpcaoDto>> Handle(ListarDepartamentosQuery request, CancellationToken cancellationToken) =>
        repository.ListarDepartamentosAsync();
}

public record ListarFiliaisDoModuloQuery(long IdUsuario, long IdModulo) : IRequest<IEnumerable<OpcaoDto>>;

public class ListarFiliaisDoModuloQueryHandler(IGeralRepository repository) : IRequestHandler<ListarFiliaisDoModuloQuery, IEnumerable<OpcaoDto>>
{
    public Task<IEnumerable<OpcaoDto>> Handle(ListarFiliaisDoModuloQuery request, CancellationToken cancellationToken) =>
        repository.ListarFiliaisDoModuloAsync(request.IdUsuario, request.IdModulo);
}
