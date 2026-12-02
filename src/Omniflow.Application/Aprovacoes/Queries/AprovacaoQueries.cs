using MediatR;
using Omniflow.Application.Dtos.Aprovacoes;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Application.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Aprovacoes.Queries;

public record ListarAprovadoresElegiveisQuery(long Id, long IdCotacao, long IdUsuario) : IRequest<IEnumerable<AprovadorElegivelDto>>;

public class ListarAprovadoresElegiveisQueryHandler(
    ISolicitacoesRepository solicitacoes,
    ICotacoesRepository cotacoes,
    IAprovacoesRepository aprovacoes) : IRequestHandler<ListarAprovadoresElegiveisQuery, IEnumerable<AprovadorElegivelDto>>
{
    public async Task<IEnumerable<AprovadorElegivelDto>> Handle(ListarAprovadoresElegiveisQuery request, CancellationToken cancellationToken)
    {
        var solicitacao = await solicitacoes.ObterAsync(request.Id);
        if (solicitacao is null || solicitacao.IdSolicitante != request.IdUsuario)
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.AguardandoEscolha)
            throw new RegraNegocioException("A escolha do aprovador só acontece quando as propostas estão aguardando sua decisão.");

        var cotacao = await cotacoes.ObterAsync(request.IdCotacao);
        if (cotacao is null || cotacao.IdSolicitacao != request.Id)
            throw new RegraNegocioException("A proposta não pertence a esta solicitação.");

        return await aprovacoes.ListarElegiveisAsync(solicitacao.IdDepartamento, solicitacao.IdFilial, cotacao.ValorTotal, solicitacao.IdSolicitante);
    }
}

public record ListarAprovacoesPendentesQuery(long IdUsuario) : IRequest<IEnumerable<AprovacaoPendenteDto>>;

public class ListarAprovacoesPendentesQueryHandler(IAprovacoesRepository aprovacoes)
    : IRequestHandler<ListarAprovacoesPendentesQuery, IEnumerable<AprovacaoPendenteDto>>
{
    public Task<IEnumerable<AprovacaoPendenteDto>> Handle(ListarAprovacoesPendentesQuery request, CancellationToken cancellationToken) =>
        aprovacoes.ListarPendentesAsync(request.IdUsuario);
}

public record ListarAprovacoesGeralQuery(long IdUsuario) : IRequest<IEnumerable<AprovacaoGeralDto>>;

public class ListarAprovacoesGeralQueryHandler(IAprovacoesRepository aprovacoes, IGeralRepository geral)
    : IRequestHandler<ListarAprovacoesGeralQuery, IEnumerable<AprovacaoGeralDto>>
{
    public async Task<IEnumerable<AprovacaoGeralDto>> Handle(ListarAprovacoesGeralQuery request, CancellationToken cancellationToken)
    {
        if (!await geral.PossuiModuloEmAlgumaFilialAsync(request.IdUsuario, Modulos.VisaoGeral))
            throw new AcessoNegadoException("A visão geral das aprovações é liberada em Permissões.");
        return await aprovacoes.ListarGeralAsync(request.IdUsuario);
    }
}

public record ListarRotaAprovacaoQuery(long Id, long IdUsuario) : IRequest<List<AprovacaoDto>>;

public class ListarRotaAprovacaoQueryHandler(AcessoSolicitacao acesso, IAprovacoesRepository aprovacoes)
    : IRequestHandler<ListarRotaAprovacaoQuery, List<AprovacaoDto>>
{
    public async Task<List<AprovacaoDto>> Handle(ListarRotaAprovacaoQuery request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        return await aprovacoes.ListarRotaAsync(request.Id);
    }
}

public record ListarHistoricoQuery(long Id, long IdUsuario) : IRequest<IEnumerable<HistoricoDto>>;

public class ListarHistoricoQueryHandler(AcessoSolicitacao acesso, ISolicitacoesRepository solicitacoes)
    : IRequestHandler<ListarHistoricoQuery, IEnumerable<HistoricoDto>>
{
    public async Task<IEnumerable<HistoricoDto>> Handle(ListarHistoricoQuery request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        return await solicitacoes.ListarHistoricoAsync(request.Id);
    }
}
