using System.Globalization;
using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Aprovacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Aprovacoes.Commands;

public record DecidirAprovacaoCommand(long Id, bool Aprovar, string? Justificativa) : IRequest
{
    public long IdUsuario { get; init; }
}

public class DecidirAprovacaoCommandValidator : AbstractValidator<DecidirAprovacaoCommand>
{
    public DecidirAprovacaoCommandValidator()
    {
        RuleFor(x => x.Justificativa).MaximumLength(1000);
        RuleFor(x => x.Justificativa).NotEmpty().When(x => !x.Aprovar).WithMessage("Informe a justificativa da reprovação.");
    }
}

public class DecidirAprovacaoCommandHandler(ISolicitacoesRepository solicitacoes, IAprovacoesRepository aprovacoes)
    : IRequestHandler<DecidirAprovacaoCommand>
{
    private static readonly CultureInfo PtBr = new("pt-BR");

    public async Task Handle(DecidirAprovacaoCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await solicitacoes.ObterAsync(request.Id)
            ?? throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.EmAprovacao)
            throw new RegraNegocioException("Esta solicitação não está aguardando aprovação.");

        var nivel = await aprovacoes.ObterPendenteAsync(request.Id)
            ?? throw new RegraNegocioException("Não há aprovação pendente para esta solicitação.");

        if (solicitacao.IdSolicitante == request.IdUsuario)
            throw new RegraNegocioException("Você não pode decidir a própria solicitação.");

        long? substituido = null;
        if (nivel.IdAprovador != request.IdUsuario)
        {
            if (!await aprovacoes.EhSuperiorAsync(request.IdUsuario, nivel.IdAprovador))
                throw new AcessoNegadoException("Você não é o aprovador desta solicitação.");
            substituido = nivel.IdAprovador;
        }

        if (await aprovacoes.ObterAlcadaSuficienteAsync(request.IdUsuario, solicitacao.IdDepartamento, solicitacao.IdFilial, nivel.Valor) is null)
            throw new RegraNegocioException($"Sua alçada não cobre {nivel.Valor.ToString("C", PtBr)} neste departamento e filial.");

        var justificativa = string.IsNullOrWhiteSpace(request.Justificativa) ? null : request.Justificativa.Trim();
        var decisao = new Decisao(request.Id, nivel.Id, request.Aprovar, justificativa, substituido);

        if (!await aprovacoes.DecidirAsync(decisao, request.IdUsuario))
            throw new RegraNegocioException("Esta aprovação já foi decidida. Atualize a tela.");
    }
}
