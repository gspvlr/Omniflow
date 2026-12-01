using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Fornecedores;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Fornecedores;
using Omniflow.Domain;

namespace Omniflow.Application.Fornecedores;

public record ListarFornecedoresQuery(long IdUsuario) : IRequest<IEnumerable<FornecedorDto>>;

public class ListarFornecedoresQueryHandler(AcessoCadastro acesso, IFornecedoresRepository repository)
    : IRequestHandler<ListarFornecedoresQuery, IEnumerable<FornecedorDto>>
{
    public async Task<IEnumerable<FornecedorDto>> Handle(ListarFornecedoresQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Fornecedores, "fornecedores");
        return await repository.ListarAsync();
    }
}

public record ObterFornecedorQuery(long Id, long IdUsuario) : IRequest<FornecedorDto>;

public class ObterFornecedorQueryHandler(AcessoCadastro acesso, IFornecedoresRepository repository)
    : IRequestHandler<ObterFornecedorQuery, FornecedorDto>
{
    public async Task<FornecedorDto> Handle(ObterFornecedorQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Fornecedores, "fornecedores");
        return await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Fornecedor não encontrado.");
    }
}
