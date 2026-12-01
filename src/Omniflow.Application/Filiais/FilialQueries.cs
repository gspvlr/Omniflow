using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Filiais;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Filiais;
using Omniflow.Domain;

namespace Omniflow.Application.Filiais;

public record ListarFiliaisQuery(long IdUsuario) : IRequest<IEnumerable<FilialDto>>;

public class ListarFiliaisQueryHandler(AcessoCadastro acesso, IFiliaisRepository repository)
    : IRequestHandler<ListarFiliaisQuery, IEnumerable<FilialDto>>
{
    public async Task<IEnumerable<FilialDto>> Handle(ListarFiliaisQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Filiais, "filiais");
        return await repository.ListarAsync();
    }
}

public record ObterFilialQuery(long Id, long IdUsuario) : IRequest<FilialDto>;

public class ObterFilialQueryHandler(AcessoCadastro acesso, IFiliaisRepository repository) : IRequestHandler<ObterFilialQuery, FilialDto>
{
    public async Task<FilialDto> Handle(ObterFilialQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Filiais, "filiais");
        return await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Filial não encontrada.");
    }
}
