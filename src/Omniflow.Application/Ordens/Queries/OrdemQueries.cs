using MediatR;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Dtos.Aprovacoes;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Domain;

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

public record ListarAprovadoresOrdemQuery(long Id, decimal Valor, long IdUsuario) : IRequest<IEnumerable<AprovadorElegivelDto>>;

public class ListarAprovadoresOrdemQueryHandler(AcessoOrdem acesso, IAprovacoesRepository aprovacoes)
    : IRequestHandler<ListarAprovadoresOrdemQuery, IEnumerable<AprovadorElegivelDto>>
{
    public async Task<IEnumerable<AprovadorElegivelDto>> Handle(ListarAprovadoresOrdemQuery request, CancellationToken cancellationToken)
    {
        var ordem = await acesso.ObterDeComprasAsync(request.Id, request.IdUsuario, SituacaoOrdem.Emitida);
        return await aprovacoes.ListarElegiveisAsync(ordem.IdDepartamento, ordem.IdFilial, request.Valor, request.IdUsuario);
    }
}

public record ListarRevisoesPendentesQuery(long IdUsuario) : IRequest<IEnumerable<RevisaoPendenteDto>>;

public class ListarRevisoesPendentesQueryHandler(IOrdensRepository repository)
    : IRequestHandler<ListarRevisoesPendentesQuery, IEnumerable<RevisaoPendenteDto>>
{
    public Task<IEnumerable<RevisaoPendenteDto>> Handle(ListarRevisoesPendentesQuery request, CancellationToken cancellationToken) =>
        repository.ListarRevisoesPendentesAsync(request.IdUsuario);
}
