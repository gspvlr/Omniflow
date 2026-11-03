using MediatR;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Aprovacoes.Commands;

public record PuxarDeVoltaCommand(long Id, long IdUsuario) : IRequest;

public class PuxarDeVoltaCommandHandler(ISolicitacoesRepository solicitacoes, IAprovacoesRepository aprovacoes)
    : IRequestHandler<PuxarDeVoltaCommand>
{
    public async Task Handle(PuxarDeVoltaCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await solicitacoes.ObterAsync(request.Id);
        if (solicitacao is null || solicitacao.IdSolicitante != request.IdUsuario)
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.EmAprovacao)
            throw new RegraNegocioException("Só é possível puxar de volta uma solicitação em aprovação.");

        if (!await aprovacoes.PuxarDeVoltaAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}

public record ReabrirEscolhaCommand(long Id, long IdUsuario) : IRequest;

public class ReabrirEscolhaCommandHandler(ISolicitacoesRepository solicitacoes) : IRequestHandler<ReabrirEscolhaCommand>
{
    public async Task Handle(ReabrirEscolhaCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await solicitacoes.ObterAsync(request.Id);
        if (solicitacao is null || solicitacao.IdSolicitante != request.IdUsuario)
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.Reprovada)
            throw new RegraNegocioException("Só é possível reabrir a escolha de uma solicitação reprovada.");

        if (!await solicitacoes.ReabrirAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
