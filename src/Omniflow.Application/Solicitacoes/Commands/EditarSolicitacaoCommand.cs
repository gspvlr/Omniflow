using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Solicitacoes.Commands;

public record EditarSolicitacaoCommand(long Id, SolicitacaoDadosInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EditarSolicitacaoCommandValidator : AbstractValidator<EditarSolicitacaoCommand>
{
    public EditarSolicitacaoCommandValidator() =>
        RuleFor(x => x.Dados).NotNull().SetValidator(new SolicitacaoDadosValidator());
}

public class EditarSolicitacaoCommandHandler(ISolicitacoesRepository repository, IGeralRepository geral)
    : IRequestHandler<EditarSolicitacaoCommand>
{
    public async Task Handle(EditarSolicitacaoCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await repository.ObterAsync(request.Id);
        if (solicitacao is null || solicitacao.IdSolicitante != request.IdUsuario)
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != SituacaoSolicitacao.Rascunho)
            throw new RegraNegocioException("Só é possível editar uma solicitação em rascunho.");

        if (!await geral.PossuiModuloAsync(request.IdUsuario, request.Dados.IdFilial, Modulos.Solicitacoes))
            throw new AcessoNegadoException("Você não pode abrir solicitações nesta filial.");

        if (!await repository.EditarAsync(request.Id, request.Dados, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
