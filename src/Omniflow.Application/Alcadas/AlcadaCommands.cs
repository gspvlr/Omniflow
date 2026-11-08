using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Alcadas;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Alcadas;
using Omniflow.Domain;

namespace Omniflow.Application.Alcadas;

public record CriarAlcadaCommand(AlcadaDadosInput Dados) : IRequest<long>
{
    public long IdUsuario { get; init; }
}

public class CriarAlcadaCommandValidator : AbstractValidator<CriarAlcadaCommand>
{
    public CriarAlcadaCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new AlcadaDadosValidator());
}

public class CriarAlcadaCommandHandler(AcessoCadastro acesso, IAlcadasRepository repository) : IRequestHandler<CriarAlcadaCommand, long>
{
    public async Task<long> Handle(CriarAlcadaCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Alcadas, "alçadas");
        var dados = request.Dados;

        var referencias = await repository.ConferirReferenciasAsync(dados.IdUsuario, dados.IdDepartamento, dados.IdFilial);
        if (!referencias.UsuarioAtivo)
            throw new RegraNegocioException("Usuário não encontrado ou inativo.");
        if (!referencias.DepartamentoAtivo)
            throw new RegraNegocioException("Departamento não encontrado ou inativo.");
        if (!referencias.FilialAtiva)
            throw new RegraNegocioException("Filial não encontrada ou inativa.");

        switch (await repository.SituacaoDoTrioAsync(dados.IdUsuario, dados.IdDepartamento, dados.IdFilial))
        {
            case true:
                throw new RegraNegocioException("Já existe uma alçada para este usuário, departamento e filial. Edite a existente.");
            case false:
                throw new RegraNegocioException("Já existe uma alçada inativa para este usuário, departamento e filial. Reative a existente e ajuste o valor.");
        }

        return await repository.CriarAsync(dados, request.IdUsuario);
    }
}

public record EditarAlcadaCommand(long Id, AlcadaValorInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EditarAlcadaCommandValidator : AbstractValidator<EditarAlcadaCommand>
{
    public EditarAlcadaCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new AlcadaValorValidator());
}

public class EditarAlcadaCommandHandler(AcessoCadastro acesso, IAlcadasRepository repository) : IRequestHandler<EditarAlcadaCommand>
{
    public async Task Handle(EditarAlcadaCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Alcadas, "alçadas");

        if (!await repository.EditarValorAsync(request.Id, request.Dados.Valor, request.IdUsuario))
            throw new NaoEncontradoException("Alçada não encontrada.");
    }
}

public record AlterarSituacaoAlcadaCommand(long Id, bool Ativo, long IdUsuario) : IRequest;

public class AlterarSituacaoAlcadaCommandHandler(AcessoCadastro acesso, IAlcadasRepository repository)
    : IRequestHandler<AlterarSituacaoAlcadaCommand>
{
    public async Task Handle(AlterarSituacaoAlcadaCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Alcadas, "alçadas");
        _ = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Alçada não encontrada.");

        if (!await repository.AlterarSituacaoAsync(request.Id, request.Ativo, request.IdUsuario))
            throw new RegraNegocioException(request.Ativo ? "A alçada já está ativa." : "A alçada já está inativa.");
    }
}
