using MediatR;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Solicitacoes;

namespace Omniflow.Application.Solicitacoes.Queries;

public record ListarMinhasSolicitacoesQuery(long IdUsuario, char? Situacao, bool TodasQueVe = false) : IRequest<IEnumerable<SolicitacaoResumoDto>>;

public class ListarMinhasSolicitacoesQueryHandler(ISolicitacoesRepository repository)
    : IRequestHandler<ListarMinhasSolicitacoesQuery, IEnumerable<SolicitacaoResumoDto>>
{
    public Task<IEnumerable<SolicitacaoResumoDto>> Handle(ListarMinhasSolicitacoesQuery request, CancellationToken cancellationToken) =>
        repository.ListarDoSolicitanteAsync(request.IdUsuario, request.Situacao, request.TodasQueVe);
}

public record ObterSolicitacaoQuery(long Id, long IdUsuario) : IRequest<SolicitacaoDto>;

public class ObterSolicitacaoQueryHandler(AcessoSolicitacao acesso) : IRequestHandler<ObterSolicitacaoQuery, SolicitacaoDto>
{
    public Task<SolicitacaoDto> Handle(ObterSolicitacaoQuery request, CancellationToken cancellationToken) =>
        acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
}
