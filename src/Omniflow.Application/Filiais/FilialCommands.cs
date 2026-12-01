using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Filiais;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Filiais;
using Omniflow.Domain;

namespace Omniflow.Application.Filiais;

public record CriarFilialCommand(FilialDadosInput Dados) : IRequest<long>
{
    public long IdUsuario { get; init; }
}

public class CriarFilialCommandValidator : AbstractValidator<CriarFilialCommand>
{
    public CriarFilialCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new FilialDadosValidator());
}

public class CriarFilialCommandHandler(AcessoCadastro acesso, IFiliaisRepository repository) : IRequestHandler<CriarFilialCommand, long>
{
    public async Task<long> Handle(CriarFilialCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Filiais, "filiais");
        var dados = RegrasFilial.Normalizar(request.Dados);

        if (await repository.CnpjEmUsoAsync(null, dados.Cnpj))
            throw new RegraNegocioException("Já existe uma filial com este CNPJ.");

        return await repository.CriarAsync(dados, request.IdUsuario);
    }
}

public record EditarFilialCommand(long Id, FilialDadosInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EditarFilialCommandValidator : AbstractValidator<EditarFilialCommand>
{
    public EditarFilialCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new FilialDadosValidator());
}

public class EditarFilialCommandHandler(AcessoCadastro acesso, IFiliaisRepository repository) : IRequestHandler<EditarFilialCommand>
{
    public async Task Handle(EditarFilialCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Filiais, "filiais");
        var dados = RegrasFilial.Normalizar(request.Dados);

        if (await repository.CnpjEmUsoAsync(request.Id, dados.Cnpj))
            throw new RegraNegocioException("Já existe uma filial com este CNPJ.");

        if (!await repository.EditarAsync(request.Id, dados, request.IdUsuario))
            throw new NaoEncontradoException("Filial não encontrada.");
    }
}

public record AlterarSituacaoFilialCommand(long Id, bool Ativo, long IdUsuario) : IRequest;

public class AlterarSituacaoFilialCommandHandler(AcessoCadastro acesso, IFiliaisRepository repository)
    : IRequestHandler<AlterarSituacaoFilialCommand>
{
    public async Task Handle(AlterarSituacaoFilialCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Filiais, "filiais");
        _ = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Filial não encontrada.");

        if (!await repository.AlterarSituacaoAsync(request.Id, request.Ativo, request.IdUsuario))
            throw new RegraNegocioException(request.Ativo ? "A filial já está ativa." : "A filial já está inativa.");
    }
}
