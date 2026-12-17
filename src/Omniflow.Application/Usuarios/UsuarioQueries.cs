using MediatR;
using Omniflow.Application.Comum;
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
        var filiais = (await acesso.FiliaisAdministradasAsync(request.IdUsuario)).ToArray();
        var lista = (await repository.ListarAsync(request.IdUsuario, filiais)).ToList();
        foreach (var item in lista)
            item.Cpf = Documentos.MascararCpf(item.Cpf);
        return lista;
    }
}

public record ObterUsuarioQuery(long Id, long IdUsuario) : IRequest<UsuarioDto>;

public class ObterUsuarioQueryHandler(AcessoUsuarios acesso, IUsuariosRepository repository) : IRequestHandler<ObterUsuarioQuery, UsuarioDto>
{
    public async Task<UsuarioDto> Handle(ObterUsuarioQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        var usuario = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Usuário não encontrado.");
        await acesso.GarantirPodeVerAsync(request.IdUsuario, usuario);
        return usuario;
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
