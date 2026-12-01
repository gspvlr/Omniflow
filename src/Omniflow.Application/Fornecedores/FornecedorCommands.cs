using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Fornecedores;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Fornecedores;
using Omniflow.Domain;

namespace Omniflow.Application.Fornecedores;

public record CriarFornecedorCommand(FornecedorDadosInput Dados) : IRequest<long>
{
    public long IdUsuario { get; init; }
}

public class CriarFornecedorCommandValidator : AbstractValidator<CriarFornecedorCommand>
{
    public CriarFornecedorCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new FornecedorDadosValidator());
}

public class CriarFornecedorCommandHandler(AcessoCadastro acesso, IFornecedoresRepository repository)
    : IRequestHandler<CriarFornecedorCommand, long>
{
    public async Task<long> Handle(CriarFornecedorCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Fornecedores, "fornecedores");
        var dados = RegrasFornecedor.Normalizar(request.Dados);

        if (await repository.DocumentoEmUsoAsync(null, dados.Documento))
            throw new RegraNegocioException("Já existe um fornecedor com este CPF/CNPJ.");

        return await repository.CriarAsync(dados, request.IdUsuario);
    }
}

public record EditarFornecedorCommand(long Id, FornecedorDadosInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EditarFornecedorCommandValidator : AbstractValidator<EditarFornecedorCommand>
{
    public EditarFornecedorCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new FornecedorDadosValidator());
}

public class EditarFornecedorCommandHandler(AcessoCadastro acesso, IFornecedoresRepository repository)
    : IRequestHandler<EditarFornecedorCommand>
{
    public async Task Handle(EditarFornecedorCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Fornecedores, "fornecedores");
        var dados = RegrasFornecedor.Normalizar(request.Dados);

        if (await repository.DocumentoEmUsoAsync(request.Id, dados.Documento))
            throw new RegraNegocioException("Já existe um fornecedor com este CPF/CNPJ.");

        if (!await repository.EditarAsync(request.Id, dados, request.IdUsuario))
            throw new NaoEncontradoException("Fornecedor não encontrado.");
    }
}

public record AlterarSituacaoFornecedorCommand(long Id, bool Ativo, long IdUsuario) : IRequest;

public class AlterarSituacaoFornecedorCommandHandler(AcessoCadastro acesso, IFornecedoresRepository repository)
    : IRequestHandler<AlterarSituacaoFornecedorCommand>
{
    public async Task Handle(AlterarSituacaoFornecedorCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Fornecedores, "fornecedores");
        _ = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Fornecedor não encontrado.");

        if (!await repository.AlterarSituacaoAsync(request.Id, request.Ativo, request.IdUsuario))
            throw new RegraNegocioException(request.Ativo ? "O fornecedor já está ativo." : "O fornecedor já está inativo.");
    }
}
