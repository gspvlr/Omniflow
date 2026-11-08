using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Departamentos;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Departamentos;
using Omniflow.Domain;

namespace Omniflow.Application.Departamentos;

public record ListarDepartamentosQuery(long IdUsuario) : IRequest<IEnumerable<DepartamentoDto>>;

public class ListarDepartamentosQueryHandler(AcessoCadastro acesso, IDepartamentosRepository repository)
    : IRequestHandler<ListarDepartamentosQuery, IEnumerable<DepartamentoDto>>
{
    public async Task<IEnumerable<DepartamentoDto>> Handle(ListarDepartamentosQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Departamentos, "departamentos");
        return await repository.ListarAsync();
    }
}

public record ObterDepartamentoQuery(long Id, long IdUsuario) : IRequest<DepartamentoDto>;

public class ObterDepartamentoQueryHandler(AcessoCadastro acesso, IDepartamentosRepository repository)
    : IRequestHandler<ObterDepartamentoQuery, DepartamentoDto>
{
    public async Task<DepartamentoDto> Handle(ObterDepartamentoQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Departamentos, "departamentos");
        return await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Departamento não encontrado.");
    }
}
