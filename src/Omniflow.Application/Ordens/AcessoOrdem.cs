using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Domain;

namespace Omniflow.Application.Ordens;

public record ConfiguracaoFornecedor(string UrlPortal, int ValidadeLinkDias);

public class AcessoOrdem(IOrdensRepository repository, IGeralRepository geral)
{
    public async Task<OrdemDto> ObterVisivelAsync(long id, long idUsuario)
    {
        var ordem = await repository.ObterAsync(id) ?? throw new NaoEncontradoException("Ordem de compra não encontrada.");

        if (ordem.IdSolicitante == idUsuario || await geral.PossuiModuloAsync(idUsuario, ordem.IdFilial, Modulos.Ordens))
            return ordem;

        throw new NaoEncontradoException("Ordem de compra não encontrada.");
    }

    public async Task<OrdemDto> ObterDeComprasAsync(long id, long idUsuario, params char[] situacoes)
    {
        var ordem = await repository.ObterAsync(id) ?? throw new NaoEncontradoException("Ordem de compra não encontrada.");

        if (!await geral.PossuiModuloAsync(idUsuario, ordem.IdFilial, Modulos.Ordens))
            throw new NaoEncontradoException("Ordem de compra não encontrada.");

        if (!situacoes.Contains(ordem.Situacao))
            throw new RegraNegocioException("A ordem de compra não está na etapa esperada para esta ação.");

        return ordem;
    }
}
