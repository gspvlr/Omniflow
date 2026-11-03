using FluentValidation;
using MediatR;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Solicitacoes.Commands;

public record CancelarSolicitacaoCommand(long Id, string Motivo) : IRequest
{
    public long IdUsuario { get; init; }
}

public class CancelarSolicitacaoCommandValidator : AbstractValidator<CancelarSolicitacaoCommand>
{
    public CancelarSolicitacaoCommandValidator() =>
        RuleFor(x => x.Motivo).NotEmpty().MaximumLength(1000);
}

public class CancelarSolicitacaoCommandHandler(ISolicitacoesRepository repository) : IRequestHandler<CancelarSolicitacaoCommand>
{
    private static readonly char[] Cancelaveis =
    [
        SituacaoSolicitacao.Rascunho,
        SituacaoSolicitacao.AguardandoCotacao,
        SituacaoSolicitacao.EmCotacao,
        SituacaoSolicitacao.AguardandoEscolha,
        SituacaoSolicitacao.Reprovada
    ];

    public async Task Handle(CancelarSolicitacaoCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await repository.ObterAsync(request.Id);
        if (solicitacao is null || solicitacao.IdSolicitante != request.IdUsuario)
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (!Cancelaveis.Contains(solicitacao.Situacao))
            throw new RegraNegocioException("Esta solicitação não pode mais ser cancelada.");

        if (!await repository.CancelarAsync(request.Id, solicitacao.Situacao, request.Motivo.Trim(), request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
