using FluentValidation;
using MediatR;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Application.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Cotacoes.Commands;

public record AssumirSolicitacaoCommand(long Id, long IdUsuario) : IRequest;

public class AssumirSolicitacaoCommandHandler(AcessoSolicitacao acesso, ISolicitacoesRepository repository)
    : IRequestHandler<AssumirSolicitacaoCommand>
{
    public async Task Handle(AssumirSolicitacaoCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterDoCompradorAsync(request.Id, request.IdUsuario, SituacaoSolicitacao.AguardandoCotacao);

        if (!await repository.AssumirAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("Outro comprador assumiu esta solicitação antes de você.");
    }
}

public record DevolverSolicitacaoCommand(long Id, string Motivo) : IRequest
{
    public long IdUsuario { get; init; }
}

public class DevolverSolicitacaoCommandValidator : AbstractValidator<DevolverSolicitacaoCommand>
{
    public DevolverSolicitacaoCommandValidator() => RuleFor(x => x.Motivo).NotEmpty().MaximumLength(1000);
}

public class DevolverSolicitacaoCommandHandler(AcessoSolicitacao acesso, ISolicitacoesRepository repository)
    : IRequestHandler<DevolverSolicitacaoCommand>
{
    public async Task Handle(DevolverSolicitacaoCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterDoCompradorAsync(request.Id, request.IdUsuario, SituacaoSolicitacao.EmCotacao);

        if (!await repository.DevolverAsync(request.Id, request.Motivo.Trim(), request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}

public record EnviarPropostasCommand(long Id, long IdUsuario) : IRequest;

public class EnviarPropostasCommandHandler(AcessoSolicitacao acesso, ISolicitacoesRepository repository, ICotacoesRepository cotacoes)
    : IRequestHandler<EnviarPropostasCommand>
{
    public async Task Handle(EnviarPropostasCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterDoCompradorAsync(request.Id, request.IdUsuario, SituacaoSolicitacao.EmCotacao);

        if ((await cotacoes.ListarDaSolicitacaoAsync(request.Id)).Count == 0)
            throw new RegraNegocioException("Inclua ao menos uma proposta antes de enviar ao solicitante.");

        if (!await repository.EnviarPropostasAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
