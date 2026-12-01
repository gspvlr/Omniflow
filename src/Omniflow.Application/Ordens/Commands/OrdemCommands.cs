using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Ordens.Commands;

public record EmitirOrdemCommand(long IdSolicitacao, DateTime? PrevisaoEntrega, string? Observacao) : IRequest<OrdemCriadaDto>
{
    public long IdUsuario { get; init; }
}

public class EmitirOrdemCommandValidator : AbstractValidator<EmitirOrdemCommand>
{
    public EmitirOrdemCommandValidator()
    {
        RuleFor(x => x.Observacao).MaximumLength(2000);
        RuleFor(x => x.PrevisaoEntrega!.Value.Date).GreaterThanOrEqualTo(_ => DateTime.Today)
            .When(x => x.PrevisaoEntrega.HasValue)
            .OverridePropertyName(nameof(EmitirOrdemCommand.PrevisaoEntrega))
            .WithMessage("A previsão de entrega não pode estar no passado.");
    }
}

public class EmitirOrdemCommandHandler(ISolicitacoesRepository solicitacoes, IGeralRepository geral, IOrdensRepository repository)
    : IRequestHandler<EmitirOrdemCommand, OrdemCriadaDto>
{
    public async Task<OrdemCriadaDto> Handle(EmitirOrdemCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await solicitacoes.ObterAsync(request.IdSolicitacao);
        if (solicitacao is null || !await geral.PossuiModuloAsync(request.IdUsuario, solicitacao.IdFilial, Modulos.Ordens))
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.Aprovada)
            throw new RegraNegocioException("A ordem de compra só pode ser emitida para uma solicitação aprovada e sem OC ativa.");

        return await repository.EmitirAsync(request.IdSolicitacao, request.PrevisaoEntrega, request.Observacao?.Trim(), request.IdUsuario)
            ?? throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}

public record EditarOrdemCommand(long Id, OrdemDadosInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EditarOrdemCommandValidator : AbstractValidator<EditarOrdemCommand>
{
    public EditarOrdemCommandValidator()
    {
        RuleFor(x => x.Dados).NotNull();
        RuleFor(x => x.Dados.EmailFornecedor).EmailAddress().MaximumLength(150).When(x => !string.IsNullOrWhiteSpace(x.Dados.EmailFornecedor));
        RuleFor(x => x.Dados.ContatoFornecedor).MaximumLength(100);
        RuleFor(x => x.Dados.CondicaoPagamento).MaximumLength(60);
        RuleFor(x => x.Dados.FormaPagamento).MaximumLength(60);
        RuleFor(x => x.Dados.ValorDesconto).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Dados.ValorFrete).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Dados.Observacao).MaximumLength(2000);
        RuleFor(x => x.Dados.MotivoRevisao).MaximumLength(1000);
        RuleFor(x => x.Dados.PrevisaoEntrega!.Value.Date).GreaterThanOrEqualTo(_ => DateTime.Today)
            .When(x => x.Dados.PrevisaoEntrega.HasValue)
            .OverridePropertyName("Dados.PrevisaoEntrega")
            .WithMessage("A previsão de entrega não pode estar no passado.");
    }
}

public class EditarOrdemCommandHandler(AcessoOrdem acesso, IOrdensRepository repository, IAprovacoesRepository aprovacoes)
    : IRequestHandler<EditarOrdemCommand>
{
    public async Task Handle(EditarOrdemCommand request, CancellationToken cancellationToken)
    {
        var ordem = await acesso.ObterDeComprasAsync(request.Id, request.IdUsuario, SituacaoOrdem.Emitida);
        var total = RegrasOrdem.CalcularTotal(ordem, request.Dados);

        var salva = total <= ordem.ValorAprovado
            ? await repository.EditarAsync(request.Id, request.Dados, total, request.IdUsuario)
            : await repository.RevisarAsync(request.Id, request.Dados, total, await EnvioAsync(ordem, request, total), request.IdUsuario);

        if (!salva)
            throw new RegraNegocioException("A ordem de compra mudou de situação. Atualize a tela.");
    }

    private async Task<EnvioRevisao> EnvioAsync(OrdemDto ordem, EditarOrdemCommand request, decimal total)
    {
        var motivo = request.Dados.MotivoRevisao?.Trim();
        if (string.IsNullOrEmpty(motivo))
            throw new RegraNegocioException("O novo total passa do valor aprovado. Informe o motivo da revisão.");

        if (request.Dados.IdAprovador is not { } idAprovador)
            throw new RegraNegocioException("O novo total passa do valor aprovado. Escolha quem vai aprovar a revisão.");

        if (idAprovador == request.IdUsuario)
            throw new RegraNegocioException("Você não pode aprovar a própria revisão.");

        var alcada = await aprovacoes.ObterAlcadaSuficienteAsync(idAprovador, ordem.IdDepartamento, ordem.IdFilial, total)
            ?? throw new RegraNegocioException("O aprovador escolhido não tem alçada suficiente para este departamento, filial e valor.");

        return new EnvioRevisao(idAprovador, alcada, motivo);
    }
}

public record DecidirRevisaoOrdemCommand(long Id, bool Aprovar, string? Justificativa) : IRequest
{
    public long IdUsuario { get; init; }
}

public class DecidirRevisaoOrdemCommandValidator : AbstractValidator<DecidirRevisaoOrdemCommand>
{
    public DecidirRevisaoOrdemCommandValidator()
    {
        RuleFor(x => x.Justificativa).MaximumLength(1000);
        RuleFor(x => x.Justificativa).NotEmpty().When(x => !x.Aprovar).WithMessage("Informe a justificativa da reprovação.");
    }
}

public class DecidirRevisaoOrdemCommandHandler(IOrdensRepository repository, IAprovacoesRepository aprovacoes)
    : IRequestHandler<DecidirRevisaoOrdemCommand>
{
    public async Task Handle(DecidirRevisaoOrdemCommand request, CancellationToken cancellationToken)
    {
        var revisao = await repository.ObterRevisaoPendenteAsync(request.Id)
            ?? throw new NaoEncontradoException("Não há revisão pendente para esta ordem de compra.");

        if (revisao.IdSolicitante == request.IdUsuario)
            throw new RegraNegocioException("Você não pode decidir a própria revisão.");

        long? substituido = null;
        if (revisao.IdAprovador != request.IdUsuario)
        {
            if (!await aprovacoes.EhSuperiorAsync(request.IdUsuario, revisao.IdAprovador))
                throw new NaoEncontradoException("Não há revisão pendente para esta ordem de compra.");
            substituido = revisao.IdAprovador;
        }

        var ordem = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Ordem de compra não encontrada.");
        if (await aprovacoes.ObterAlcadaSuficienteAsync(request.IdUsuario, ordem.IdDepartamento, ordem.IdFilial, revisao.Valor) is null)
            throw new RegraNegocioException("Sua alçada não cobre o novo total neste departamento e filial.");

        var justificativa = string.IsNullOrWhiteSpace(request.Justificativa) ? null : request.Justificativa.Trim();
        if (!await repository.DecidirRevisaoAsync(new DecisaoRevisao(revisao.Id, request.Aprovar, justificativa, substituido), request.IdUsuario))
            throw new RegraNegocioException("Esta revisão já foi decidida. Atualize a tela.");
    }
}

public record AceitarDivergenciaCommand(long Id, long IdUsuario) : IRequest;

public class AceitarDivergenciaCommandHandler(AcessoOrdem acesso, IOrdensRepository repository) : IRequestHandler<AceitarDivergenciaCommand>
{
    public async Task Handle(AceitarDivergenciaCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterDeComprasAsync(request.Id, request.IdUsuario, SituacaoOrdem.ConfirmadaComDivergencia);

        if (!await repository.AceitarDivergenciaAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("A ordem de compra mudou de situação. Atualize a tela.");
    }
}

public record ReceberOrdemCommand(long Id, long IdUsuario) : IRequest;

public class ReceberOrdemCommandHandler(AcessoOrdem acesso, IOrdensRepository repository) : IRequestHandler<ReceberOrdemCommand>
{
    public async Task Handle(ReceberOrdemCommand request, CancellationToken cancellationToken)
    {
        var ordem = await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);

        if (ordem.Situacao != SituacaoOrdem.Confirmada)
            throw new RegraNegocioException("Só é possível registrar o recebimento de uma OC confirmada pelo fornecedor.");

        if (!await repository.ReceberAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("A ordem de compra mudou de situação. Atualize a tela.");
    }
}

public record CancelarOrdemCommand(long Id, string Motivo) : IRequest
{
    public long IdUsuario { get; init; }
}

public class CancelarOrdemCommandValidator : AbstractValidator<CancelarOrdemCommand>
{
    public CancelarOrdemCommandValidator() => RuleFor(x => x.Motivo).NotEmpty().MaximumLength(1000);
}

public class CancelarOrdemCommandHandler(AcessoOrdem acesso, IOrdensRepository repository) : IRequestHandler<CancelarOrdemCommand>
{
    public async Task Handle(CancelarOrdemCommand request, CancellationToken cancellationToken)
    {
        var ordem = await acesso.ObterDeComprasAsync(request.Id, request.IdUsuario,
            SituacaoOrdem.Emitida, SituacaoOrdem.EnviadaFornecedor, SituacaoOrdem.ConfirmadaComDivergencia, SituacaoOrdem.RecusadaFornecedor);

        if (!await repository.CancelarAsync(request.Id, ordem.Situacao, request.Motivo.Trim(), request.IdUsuario))
            throw new RegraNegocioException("A ordem de compra mudou de situação. Atualize a tela.");
    }
}
