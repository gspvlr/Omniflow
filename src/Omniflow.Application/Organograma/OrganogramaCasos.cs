using MediatR;
using Omniflow.Application.Dtos.Organograma;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Organograma;
using Omniflow.Domain;

namespace Omniflow.Application.Organograma;

public record ObterOrganogramaQuery(long IdUsuario) : IRequest<OrganogramaDto>;

public class ObterOrganogramaQueryHandler(IOrganogramaRepository repository, IGeralRepository geral) : IRequestHandler<ObterOrganogramaQuery, OrganogramaDto>
{
    public async Task<OrganogramaDto> Handle(ObterOrganogramaQuery request, CancellationToken cancellationToken)
    {
        if (!(await geral.IdsFiliaisDoModuloAsync(request.IdUsuario, Modulos.Organograma)).Any())
            throw new AcessoNegadoException("Você não tem acesso ao organograma.");

        var veAlcadas = (await geral.IdsFiliaisDoModuloAsync(request.IdUsuario, Modulos.Alcadas)).Any()
            || (await geral.IdsFiliaisDoModuloAsync(request.IdUsuario, Modulos.VisaoGeral)).Any();

        return new OrganogramaDto(
            request.IdUsuario,
            await repository.ListarColaboradoresAsync(),
            veAlcadas ? await repository.ListarAlcadasAsync() : null);
    }
}
