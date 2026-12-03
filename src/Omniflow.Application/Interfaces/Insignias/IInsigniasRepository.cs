using Omniflow.Application.Dtos.Insignias;

namespace Omniflow.Application.Interfaces.Insignias;

public interface IInsigniasRepository
{
    Task<IReadOnlyDictionary<string, decimal>> ApurarValoresAsync(long idUsuario);
    Task ConcederAsync(long idUsuario, IEnumerable<(string Chave, int Nivel)> concessoes);
    Task<IEnumerable<ConcessaoDto>> ListarConcessoesAsync(long idUsuario);
    Task MarcarVistasAsync(long idUsuario);
}
