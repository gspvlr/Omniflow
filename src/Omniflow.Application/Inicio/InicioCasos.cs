using MediatR;
using Omniflow.Application.Dtos.Inicio;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Inicio;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Inicio;

public record ListarFavoritosQuery(long IdUsuario) : IRequest<IEnumerable<FavoritoDto>>;

public class ListarFavoritosQueryHandler(IInicioRepository repository) : IRequestHandler<ListarFavoritosQuery, IEnumerable<FavoritoDto>>
{
    public Task<IEnumerable<FavoritoDto>> Handle(ListarFavoritosQuery request, CancellationToken cancellationToken) =>
        repository.ListarFavoritosAsync(request.IdUsuario);
}

public record AlternarFavoritoCommand(long IdUsuario, long IdModulo) : IRequest<bool>;

public class AlternarFavoritoCommandHandler(IInicioRepository repository, IGeralRepository geral) : IRequestHandler<AlternarFavoritoCommand, bool>
{
    public const int Limite = 5;

    public async Task<bool> Handle(AlternarFavoritoCommand request, CancellationToken cancellationToken)
    {
        if (await repository.RemoverFavoritoAsync(request.IdUsuario, request.IdModulo))
            return false;

        if (!await geral.PossuiModuloEmAlgumaFilialAsync(request.IdUsuario, request.IdModulo))
            throw new AcessoNegadoException("Você não tem acesso a essa tela para fixá-la.");

        if (!await repository.AdicionarFavoritoAsync(request.IdUsuario, request.IdModulo, Limite))
            throw new RegraNegocioException($"Você pode fixar no máximo {Limite} atalhos. Tire um para fixar outro.");

        return true;
    }
}

public record ListarPendenciasQuery(long IdUsuario) : IRequest<IEnumerable<PendenciaDto>>;

public class ListarPendenciasQueryHandler(
    IAprovacoesRepository aprovacoes,
    ISolicitacoesRepository solicitacoes,
    IOrdensRepository ordens,
    IGeralRepository geral) : IRequestHandler<ListarPendenciasQuery, IEnumerable<PendenciaDto>>
{
    public async Task<IEnumerable<PendenciaDto>> Handle(ListarPendenciasQuery request, CancellationToken cancellationToken)
    {
        var id = request.IdUsuario;
        var lista = new List<PendenciaDto>
        {
            new("aprovar", "Aprovações aguardando você", (await aprovacoes.ListarPendentesAsync(id)).Count(), "/aprovacoes"),
            new("escolher", "Propostas para você escolher", (await solicitacoes.ListarDoSolicitanteAsync(id, SituacaoSolicitacao.AguardandoEscolha)).Count(), "/solicitacoes?visao=decidir"),
            new("cotar", "Solicitações para cotar", (await solicitacoes.ListarFilaCotacaoAsync(id)).Count(), "/cotacoes")
        };

        if (await geral.PossuiModuloEmAlgumaFilialAsync(id, Modulos.Ordens))
        {
            lista.Add(new("enviar-oc", "Ordens para enviar ao fornecedor", (await ordens.ListarAsync(id, SituacaoOrdem.Emitida)).Count(), "/ordens"));
            lista.Add(new("divergencia", "Ordens com divergência do fornecedor", (await ordens.ListarAsync(id, SituacaoOrdem.ConfirmadaComDivergencia)).Count(), "/ordens"));
            lista.Add(new("receber", "Ordens confirmadas para receber", (await ordens.ListarAsync(id, SituacaoOrdem.Confirmada)).Count(), "/ordens"));
        }

        return lista.Where(p => p.Quantidade > 0);
    }
}

public record ListarOrcamentosQuery : IRequest<IEnumerable<OrcamentoDepartamentoDto>>;

public class ListarOrcamentosQueryHandler(IInicioRepository repository) : IRequestHandler<ListarOrcamentosQuery, IEnumerable<OrcamentoDepartamentoDto>>
{
    public Task<IEnumerable<OrcamentoDepartamentoDto>> Handle(ListarOrcamentosQuery request, CancellationToken cancellationToken) =>
        repository.ListarOrcamentosAsync();
}
