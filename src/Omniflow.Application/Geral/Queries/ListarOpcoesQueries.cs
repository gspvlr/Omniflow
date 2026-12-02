using MediatR;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Interfaces.Geral;

namespace Omniflow.Application.Geral.Queries;

public record ListarDepartamentosQuery : IRequest<IEnumerable<DepartamentoOpcaoDto>>;

public class ListarDepartamentosQueryHandler(IGeralRepository repository) : IRequestHandler<ListarDepartamentosQuery, IEnumerable<DepartamentoOpcaoDto>>
{
    public Task<IEnumerable<DepartamentoOpcaoDto>> Handle(ListarDepartamentosQuery request, CancellationToken cancellationToken) =>
        repository.ListarDepartamentosAsync();
}

public record ListarCategoriasQuery : IRequest<IEnumerable<OpcaoDto>>;

public class ListarCategoriasQueryHandler(IGeralRepository repository) : IRequestHandler<ListarCategoriasQuery, IEnumerable<OpcaoDto>>
{
    public Task<IEnumerable<OpcaoDto>> Handle(ListarCategoriasQuery request, CancellationToken cancellationToken) =>
        repository.ListarCategoriasAsync();
}

public record ListarUsuariosQuery : IRequest<IEnumerable<UsuarioOpcaoDto>>;

public class ListarUsuariosQueryHandler(IGeralRepository repository) : IRequestHandler<ListarUsuariosQuery, IEnumerable<UsuarioOpcaoDto>>
{
    public Task<IEnumerable<UsuarioOpcaoDto>> Handle(ListarUsuariosQuery request, CancellationToken cancellationToken) =>
        repository.ListarUsuariosAsync();
}

public record BuscarFornecedoresQuery(string? Busca) : IRequest<IEnumerable<FornecedorOpcaoDto>>;

public class BuscarFornecedoresQueryHandler(IGeralRepository repository) : IRequestHandler<BuscarFornecedoresQuery, IEnumerable<FornecedorOpcaoDto>>
{
    public Task<IEnumerable<FornecedorOpcaoDto>> Handle(BuscarFornecedoresQuery request, CancellationToken cancellationToken) =>
        repository.BuscarFornecedoresAsync(request.Busca);
}

public record ListarFiliaisDoModuloQuery(long IdUsuario, long IdModulo) : IRequest<IEnumerable<OpcaoDto>>;

public class ListarFiliaisDoModuloQueryHandler(IGeralRepository repository) : IRequestHandler<ListarFiliaisDoModuloQuery, IEnumerable<OpcaoDto>>
{
    public Task<IEnumerable<OpcaoDto>> Handle(ListarFiliaisDoModuloQuery request, CancellationToken cancellationToken) =>
        repository.ListarFiliaisDoModuloAsync(request.IdUsuario, request.IdModulo);
}
