using Omniflow.Application.Dtos.Inicio;

namespace Omniflow.Application.Interfaces.Inicio;

public interface IInicioRepository
{
    Task<IEnumerable<FavoritoDto>> ListarFavoritosAsync(long idUsuario);
    Task<IEnumerable<OrcamentoDepartamentoDto>> ListarOrcamentosAsync();
    Task<bool> RemoverFavoritoAsync(long idUsuario, long idModulo);
    Task<bool> AdicionarFavoritoAsync(long idUsuario, long idModulo, int limite);
}
