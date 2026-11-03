using FluentValidation;
using MediatR;
using Omniflow.Application.Cotacoes;
using Omniflow.Application.Dtos.Aprovacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Aprovacoes.Commands;

public record EscolherPropostaCommand(long Id, long IdCotacao, long IdAprovador, string? Motivo) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EscolherPropostaCommandValidator : AbstractValidator<EscolherPropostaCommand>
{
    public EscolherPropostaCommandValidator()
    {
        RuleFor(x => x.IdCotacao).GreaterThan(0);
        RuleFor(x => x.IdAprovador).GreaterThan(0);
        RuleFor(x => x.Motivo).MaximumLength(1000);
    }
}

public class EscolherPropostaCommandHandler(
    ISolicitacoesRepository solicitacoes,
    ICotacoesRepository cotacoes,
    IAprovacoesRepository aprovacoes) : IRequestHandler<EscolherPropostaCommand>
{
    public async Task Handle(EscolherPropostaCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await solicitacoes.ObterAsync(request.Id);
        if (solicitacao is null || solicitacao.IdSolicitante != request.IdUsuario)
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.AguardandoEscolha)
            throw new RegraNegocioException("A escolha só pode ser feita quando as propostas estão aguardando sua decisão.");

        var propostas = await cotacoes.ListarDaSolicitacaoAsync(request.Id);
        var escolhida = propostas.FirstOrDefault(c => c.Id == request.IdCotacao)
            ?? throw new RegraNegocioException("A proposta escolhida não pertence a esta solicitação.");

        if (escolhida.Validade is { } validade && validade.Date < DateTime.Today)
            throw new RegraNegocioException("A proposta escolhida está vencida. Peça ao comprador para atualizá-la.");

        var motivo = string.IsNullOrWhiteSpace(request.Motivo) ? null : request.Motivo.Trim();
        if (escolhida.ValorTotal > RegrasProposta.MarcarMenorValor(propostas) && motivo is null)
            throw new RegraNegocioException("Informe o motivo de não escolher a proposta completa de menor valor.");

        if (request.IdAprovador == request.IdUsuario)
            throw new RegraNegocioException("Você não pode aprovar a própria solicitação.");

        var alcada = await aprovacoes.ObterAlcadaSuficienteAsync(
                request.IdAprovador, solicitacao.IdDepartamento, solicitacao.IdFilial, escolhida.ValorTotal)
            ?? throw new RegraNegocioException("O aprovador escolhido não tem alçada suficiente para este departamento, filial e valor.");

        var envio = new EnvioAprovacao(request.Id, escolhida.Id, request.IdAprovador, escolhida.ValorTotal, alcada, motivo);
        if (!await aprovacoes.EnviarParaAprovacaoAsync(envio, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
