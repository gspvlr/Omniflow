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

        RegrasAlcada.GarantirReferencias(
            await repository.ConferirReferenciasAsync(dados.IdUsuario, [dados.IdDepartamento], [dados.IdFilial]));
        await AcessoAlcadas.GarantirAsync(acesso, request.IdUsuario, dados.IdUsuario, [dados.IdFilial]);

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

public record CriarAlcadasEmLoteCommand(AlcadaLoteInput Dados) : IRequest<AlcadaLoteDto>
{
    public long IdUsuario { get; init; }
}

public class CriarAlcadasEmLoteCommandValidator : AbstractValidator<CriarAlcadasEmLoteCommand>
{
    public CriarAlcadasEmLoteCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new AlcadaLoteValidator());
}

public class CriarAlcadasEmLoteCommandHandler(AcessoCadastro acesso, IAlcadasRepository repository)
    : IRequestHandler<CriarAlcadasEmLoteCommand, AlcadaLoteDto>
{
    public async Task<AlcadaLoteDto> Handle(CriarAlcadasEmLoteCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Alcadas, "alçadas");
        var dados = request.Dados with
        {
            Departamentos = [.. request.Dados.Departamentos.Distinct()],
            Filiais = [.. request.Dados.Filiais.Distinct()]
        };

        RegrasAlcada.GarantirReferencias(
            await repository.ConferirReferenciasAsync(dados.IdUsuario, dados.Departamentos, dados.Filiais));
        await AcessoAlcadas.GarantirAsync(acesso, request.IdUsuario, dados.IdUsuario, dados.Filiais);

        return await repository.CriarEmLoteAsync(dados, request.IdUsuario);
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
        var alcada = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Alçada não encontrada.");
        await AcessoAlcadas.GarantirAsync(acesso, request.IdUsuario, alcada.IdUsuario, [alcada.IdFilial]);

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
        var alcada = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Alçada não encontrada.");
        await AcessoAlcadas.GarantirAsync(acesso, request.IdUsuario, alcada.IdUsuario, [alcada.IdFilial]);

        if (!await repository.AlterarSituacaoAsync(request.Id, request.Ativo, request.IdUsuario))
            throw new RegraNegocioException(request.Ativo ? "A alçada já está ativa." : "A alçada já está inativa.");
    }
}

public record ExcluirAlcadaCommand(long Id, long IdUsuario) : IRequest;

public class ExcluirAlcadaCommandHandler(AcessoCadastro acesso, IAlcadasRepository repository)
    : IRequestHandler<ExcluirAlcadaCommand>
{
    public async Task Handle(ExcluirAlcadaCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Alcadas, "alçadas");
        var alcada = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Alçada não encontrada.");
        await AcessoAlcadas.GarantirAsync(acesso, request.IdUsuario, alcada.IdUsuario, [alcada.IdFilial]);
        await repository.ExcluirAsync(request.Id, request.IdUsuario);
    }
}

public static class AcessoAlcadas
{
    public static async Task GarantirAsync(AcessoCadastro acesso, long idEditor, long idAprovador, IEnumerable<long> filiais)
    {
        if (idAprovador == idEditor)
            throw new RegraNegocioException("Você não pode criar ou alterar a própria alçada. Peça a outro administrador.");

        await acesso.GarantirFiliaisAsync(idEditor, Modulos.Alcadas, filiais,
            "Você só pode mexer em alçadas das filiais em que administra alçadas.");
    }
}
