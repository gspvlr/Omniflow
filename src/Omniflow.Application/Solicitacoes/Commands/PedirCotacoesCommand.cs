using FluentValidation;
using MediatR;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Solicitacoes.Commands;

public record PedirCotacoesCommand(long Id, string Motivo) : IRequest
{
    public long IdUsuario { get; init; }
}

public class PedirCotacoesCommandValidator : AbstractValidator<PedirCotacoesCommand>
{
    public PedirCotacoesCommandValidator() => RuleFor(x => x.Motivo).NotEmpty().MaximumLength(1000);
}

public class PedirCotacoesCommandHandler(ISolicitacoesRepository repository) : IRequestHandler<PedirCotacoesCommand>
{
    public async Task Handle(PedirCotacoesCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await repository.ObterAsync(request.Id);
        if (solicitacao is null || solicitacao.IdSolicitante != request.IdUsuario)
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.AguardandoEscolha)
            throw new RegraNegocioException("Só é possível pedir mais cotações enquanto a escolha está pendente.");

        if (!await repository.PedirCotacoesAsync(request.Id, request.Motivo.Trim(), request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
