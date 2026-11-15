using MediatR;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Ordens;

namespace Omniflow.Application.Ordens.Queries;

public record ListarOrdensQuery(long IdUsuario, char? Situacao) : IRequest<IEnumerable<OrdemResumoDto>>;

public class ListarOrdensQueryHandler(IOrdensRepository repository) : IRequestHandler<ListarOrdensQuery, IEnumerable<OrdemResumoDto>>
{
    public Task<IEnumerable<OrdemResumoDto>> Handle(ListarOrdensQuery request, CancellationToken cancellationToken) =>
        repository.ListarAsync(request.IdUsuario, request.Situacao);
}

public record ObterOrdemQuery(long Id, long IdUsuario) : IRequest<OrdemDto>;

public class ObterOrdemQueryHandler(AcessoOrdem acesso) : IRequestHandler<ObterOrdemQuery, OrdemDto>
{
    public Task<OrdemDto> Handle(ObterOrdemQuery request, CancellationToken cancellationToken) =>
        acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
}

public record ListarHistoricoOrdemQuery(long Id, long IdUsuario) : IRequest<IEnumerable<HistoricoDto>>;

public class ListarHistoricoOrdemQueryHandler(AcessoOrdem acesso, IOrdensRepository repository)
    : IRequestHandler<ListarHistoricoOrdemQuery, IEnumerable<HistoricoDto>>
{
    public async Task<IEnumerable<HistoricoDto>> Handle(ListarHistoricoOrdemQuery request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        return await repository.ListarHistoricoAsync(request.Id);
    }
}
