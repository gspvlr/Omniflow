using MediatR;
using Omniflow.Application.Dtos.Cotacoes;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Application.Solicitacoes;

namespace Omniflow.Application.Cotacoes.Queries;

public record ListarFilaCotacaoQuery(long IdUsuario) : IRequest<IEnumerable<SolicitacaoResumoDto>>;

public class ListarFilaCotacaoQueryHandler(ISolicitacoesRepository repository)
    : IRequestHandler<ListarFilaCotacaoQuery, IEnumerable<SolicitacaoResumoDto>>
{
    public Task<IEnumerable<SolicitacaoResumoDto>> Handle(ListarFilaCotacaoQuery request, CancellationToken cancellationToken) =>
        repository.ListarFilaCotacaoAsync(request.IdUsuario);
}

public record ListarCotacoesQuery(long IdSolicitacao, long IdUsuario) : IRequest<List<CotacaoDto>>;

public class ListarCotacoesQueryHandler(AcessoSolicitacao acesso, ICotacoesRepository repository)
    : IRequestHandler<ListarCotacoesQuery, List<CotacaoDto>>
{
    public async Task<List<CotacaoDto>> Handle(ListarCotacoesQuery request, CancellationToken cancellationToken)
    {
        await acesso.ObterComPropostasVisiveisAsync(request.IdSolicitacao, request.IdUsuario);
        var propostas = await repository.ListarDaSolicitacaoAsync(request.IdSolicitacao);
        if (propostas.Count > 0)
            RegrasProposta.MarcarMenorValor(propostas);
        return propostas;
    }
}
