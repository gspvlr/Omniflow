using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Alcadas;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Alcadas;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Domain;

namespace Omniflow.Application.Alcadas;

public record ListarAlcadasQuery(long IdUsuario) : IRequest<IEnumerable<AlcadaDto>>;

public class ListarAlcadasQueryHandler(AcessoCadastro acesso, IAlcadasRepository repository)
    : IRequestHandler<ListarAlcadasQuery, IEnumerable<AlcadaDto>>
{
    public async Task<IEnumerable<AlcadaDto>> Handle(ListarAlcadasQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Alcadas, "alçadas");
        var filiais = (await acesso.FiliaisPermitidasAsync(request.IdUsuario, Modulos.Alcadas)).ToArray();
        return await repository.ListarAsync(filiais);
    }
}

public record ObterAlcadaQuery(long Id, long IdUsuario) : IRequest<AlcadaDto>;

public class ObterAlcadaQueryHandler(AcessoCadastro acesso, IAlcadasRepository repository) : IRequestHandler<ObterAlcadaQuery, AlcadaDto>
{
    public async Task<AlcadaDto> Handle(ObterAlcadaQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Alcadas, "alçadas");
        var alcada = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Alçada não encontrada.");
        await acesso.GarantirFiliaisAsync(request.IdUsuario, Modulos.Alcadas, [alcada.IdFilial],
            "Você só pode ver alçadas das filiais em que administra alçadas.");
        return alcada;
    }
}

public record ObterApoioAlcadasQuery(long IdUsuario) : IRequest<ApoioAlcadasDto>;

public class ObterApoioAlcadasQueryHandler(AcessoCadastro acesso, IAlcadasRepository repository, IGeralRepository geral)
    : IRequestHandler<ObterApoioAlcadasQuery, ApoioAlcadasDto>
{
    public async Task<ApoioAlcadasDto> Handle(ObterApoioAlcadasQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario, Modulos.Alcadas, "alçadas");
        return new ApoioAlcadasDto(
            await repository.ListarUsuariosAtivosAsync(),
            await geral.ListarDepartamentosAsync(),
            await geral.ListarFiliaisDoModuloAsync(request.IdUsuario, Modulos.Alcadas));
    }
}
