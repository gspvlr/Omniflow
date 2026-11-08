using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Departamentos;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Departamentos;
using Omniflow.Domain;

namespace Omniflow.Application.Departamentos;

public record CriarDepartamentoCommand(DepartamentoDadosInput Dados) : IRequest<long>
{
    public long IdUsuario { get; init; }
}

public class CriarDepartamentoCommandValidator : AbstractValidator<CriarDepartamentoCommand>
{
    public CriarDepartamentoCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new DepartamentoDadosValidator());
}

public class CriarDepartamentoCommandHandler(AcessoCadastro acesso, IDepartamentosRepository repository)
    : IRequestHandler<CriarDepartamentoCommand, long>
{
    public async Task<long> Handle(CriarDepartamentoCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Departamentos, "departamentos");
        var dados = RegrasDepartamento.Normalizar(request.Dados);

        if (await repository.NomeEmUsoAsync(null, dados.Nome))
            throw new RegraNegocioException("Já existe um departamento com este nome.");

        if (dados.IdResponsavel is { } idResponsavel && !await repository.ResponsavelAtivoAsync(idResponsavel))
            throw new RegraNegocioException("Responsável não encontrado ou inativo.");

        return await repository.CriarAsync(dados, request.IdUsuario);
    }
}

public record EditarDepartamentoCommand(long Id, DepartamentoDadosInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EditarDepartamentoCommandValidator : AbstractValidator<EditarDepartamentoCommand>
{
    public EditarDepartamentoCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new DepartamentoDadosValidator());
}

public class EditarDepartamentoCommandHandler(AcessoCadastro acesso, IDepartamentosRepository repository)
    : IRequestHandler<EditarDepartamentoCommand>
{
    public async Task Handle(EditarDepartamentoCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Departamentos, "departamentos");
        var dados = RegrasDepartamento.Normalizar(request.Dados);

        if (await repository.NomeEmUsoAsync(request.Id, dados.Nome))
            throw new RegraNegocioException("Já existe um departamento com este nome.");

        if (dados.IdResponsavel is { } idResponsavel && !await repository.ResponsavelAtivoAsync(idResponsavel))
            throw new RegraNegocioException("Responsável não encontrado ou inativo.");

        if (!await repository.EditarAsync(request.Id, dados, request.IdUsuario))
            throw new NaoEncontradoException("Departamento não encontrado.");
    }
}

public record AlterarSituacaoDepartamentoCommand(long Id, bool Ativo, long IdUsuario) : IRequest;

public class AlterarSituacaoDepartamentoCommandHandler(AcessoCadastro acesso, IDepartamentosRepository repository)
    : IRequestHandler<AlterarSituacaoDepartamentoCommand>
{
    public async Task Handle(AlterarSituacaoDepartamentoCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Departamentos, "departamentos");
        _ = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Departamento não encontrado.");

        if (!await repository.AlterarSituacaoAsync(request.Id, request.Ativo, request.IdUsuario))
            throw new RegraNegocioException(request.Ativo ? "O departamento já está ativo." : "O departamento já está inativo.");
    }
}
