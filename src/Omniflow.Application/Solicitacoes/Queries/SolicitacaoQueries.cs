using MediatR;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Solicitacoes.Queries;

public record ListarMinhasSolicitacoesQuery(long IdUsuario, char? Situacao) : IRequest<IEnumerable<SolicitacaoResumoDto>>;

public class ListarMinhasSolicitacoesQueryHandler(ISolicitacoesRepository repository)
    : IRequestHandler<ListarMinhasSolicitacoesQuery, IEnumerable<SolicitacaoResumoDto>>
{
    public Task<IEnumerable<SolicitacaoResumoDto>> Handle(ListarMinhasSolicitacoesQuery request, CancellationToken cancellationToken) =>
        repository.ListarDoSolicitanteAsync(request.IdUsuario, request.Situacao);
}

public record ObterSolicitacaoQuery(long Id, long IdUsuario) : IRequest<SolicitacaoDto>;

public class ObterSolicitacaoQueryHandler(ISolicitacoesRepository repository, IGeralRepository geral)
    : IRequestHandler<ObterSolicitacaoQuery, SolicitacaoDto>
{
    public async Task<SolicitacaoDto> Handle(ObterSolicitacaoQuery request, CancellationToken cancellationToken)
    {
        var solicitacao = await repository.ObterAsync(request.Id)
            ?? throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.IdSolicitante == request.IdUsuario)
            return solicitacao;

        var podeVer = solicitacao.Situacao != SituacaoSolicitacao.Rascunho
            && (await geral.PossuiModuloAsync(request.IdUsuario, solicitacao.IdFilial, Modulos.Cotacoes)
                || await repository.EhAprovadorAsync(request.Id, request.IdUsuario));

        return podeVer ? solicitacao : throw new NaoEncontradoException("Solicitação não encontrada.");
    }
}
