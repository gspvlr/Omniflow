using MediatR;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Solicitacoes.Commands;

public record EnviarSolicitacaoCommand(long Id, long IdUsuario) : IRequest;

public class EnviarSolicitacaoCommandHandler(ISolicitacoesRepository repository) : IRequestHandler<EnviarSolicitacaoCommand>
{
    public async Task Handle(EnviarSolicitacaoCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await repository.ObterAsync(request.Id);
        if (solicitacao is null || solicitacao.IdSolicitante != request.IdUsuario)
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.Rascunho)
            throw new RegraNegocioException("Só é possível enviar uma solicitação em rascunho.");

        if (solicitacao.QuantidadeItens == 0)
            throw new RegraNegocioException("Informe ao menos um item antes de enviar.");

        if (solicitacao.DataNecessidade.Date < DateTime.Today)
            throw new RegraNegocioException("A data de necessidade já passou. Ajuste antes de enviar.");

        if (!await repository.EnviarAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
