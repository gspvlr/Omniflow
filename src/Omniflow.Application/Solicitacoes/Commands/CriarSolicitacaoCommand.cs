using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Solicitacoes.Commands;

public record CriarSolicitacaoCommand(SolicitacaoDadosInput Dados) : IRequest<SolicitacaoCriadaDto>
{
    public long IdUsuario { get; init; }
}

public class CriarSolicitacaoCommandValidator : AbstractValidator<CriarSolicitacaoCommand>
{
    public CriarSolicitacaoCommandValidator() =>
        RuleFor(x => x.Dados).NotNull().SetValidator(new SolicitacaoDadosValidator());
}

public class CriarSolicitacaoCommandHandler(ISolicitacoesRepository repository, IGeralRepository geral)
    : IRequestHandler<CriarSolicitacaoCommand, SolicitacaoCriadaDto>
{
    public async Task<SolicitacaoCriadaDto> Handle(CriarSolicitacaoCommand request, CancellationToken cancellationToken)
    {
        if (!await geral.PossuiModuloAsync(request.IdUsuario, request.Dados.IdFilial, Modulos.Solicitacoes))
            throw new AcessoNegadoException("Você não pode abrir solicitações nesta filial.");

        var criada = await repository.CriarAsync(request.Dados, request.IdUsuario);
        await repository.EnviarAsync(criada.Id, request.IdUsuario);
        return criada;
    }
}
