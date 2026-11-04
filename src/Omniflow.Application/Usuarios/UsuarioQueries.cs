using MediatR;
using Omniflow.Application.Dtos.Usuarios;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Usuarios;

namespace Omniflow.Application.Usuarios;

public record ListarUsuariosQuery(long IdUsuario) : IRequest<IEnumerable<UsuarioResumoDto>>;

public class ListarUsuariosQueryHandler(AcessoUsuarios acesso, IUsuariosRepository repository)
    : IRequestHandler<ListarUsuariosQuery, IEnumerable<UsuarioResumoDto>>
{
    public async Task<IEnumerable<UsuarioResumoDto>> Handle(ListarUsuariosQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        return await repository.ListarAsync();
    }
}

public record ObterUsuarioQuery(long Id, long IdUsuario) : IRequest<UsuarioDto>;

public class ObterUsuarioQueryHandler(AcessoUsuarios acesso, IUsuariosRepository repository) : IRequestHandler<ObterUsuarioQuery, UsuarioDto>
{
    public async Task<UsuarioDto> Handle(ObterUsuarioQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        return await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Usuário não encontrado.");
    }
}

public record ObterApoioUsuariosQuery(long IdUsuario) : IRequest<ApoioUsuariosDto>;

public class ObterApoioUsuariosQueryHandler(AcessoUsuarios acesso, IUsuariosRepository repository, IGeralRepository geral)
    : IRequestHandler<ObterApoioUsuariosQuery, ApoioUsuariosDto>
{
    public async Task<ApoioUsuariosDto> Handle(ObterApoioUsuariosQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        return new ApoioUsuariosDto(
            await repository.ListarFiliaisAsync(),
            await geral.ListarDepartamentosAsync(),
            await repository.ListarModulosAsync(),
            await repository.ListarGestoresAsync(),
            await repository.ListarCargosAsync());
    }
}
