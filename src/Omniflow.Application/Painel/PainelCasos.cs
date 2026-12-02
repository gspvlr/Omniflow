using MediatR;
using Omniflow.Application.Dtos.Painel;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Painel;
using Omniflow.Domain;

namespace Omniflow.Application.Painel;

public record ObterPainelQuery(long IdUsuario, DateTime? Desde) : IRequest<PainelDto>;

public class ObterPainelQueryHandler(IPainelRepository repository, IGeralRepository geral) : IRequestHandler<ObterPainelQuery, PainelDto>
{
    public async Task<PainelDto> Handle(ObterPainelQuery request, CancellationToken cancellationToken)
    {
        var doPainel = (await geral.IdsFiliaisDoModuloAsync(request.IdUsuario, Modulos.Painel)).ToList();
        if (doPainel.Count == 0)
            throw new AcessoNegadoException("Você não tem acesso ao painel de compras.");

        var visaoGeral = (await geral.IdsFiliaisDoModuloAsync(request.IdUsuario, Modulos.VisaoGeral)).ToList();
        var filiais = doPainel.Union(visaoGeral).ToList();
        var hoje = DateTime.Today;
        var limite = new DateTime(hoje.Year - 2, hoje.Month, 1);
        var desde = request.Desde is { } d && d > limite ? d.Date : limite;

        return new PainelDto(
            visaoGeral.Count > 0,
            await repository.ListarSolicitacoesAsync(filiais, desde),
            await repository.ListarItensAsync(filiais, desde),
            await repository.ListarFiliaisAsync(filiais),
            await repository.ListarDepartamentosAsync(),
            await geral.ListarCategoriasAsync());
    }
}
