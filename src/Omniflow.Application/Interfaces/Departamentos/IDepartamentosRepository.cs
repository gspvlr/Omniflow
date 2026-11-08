using Omniflow.Application.Dtos.Departamentos;

namespace Omniflow.Application.Interfaces.Departamentos;

public interface IDepartamentosRepository
{
    Task<IEnumerable<DepartamentoDto>> ListarAsync();
    Task<DepartamentoDto?> ObterAsync(long id);
    Task<bool> NomeEmUsoAsync(long? id, string nome);
    Task<bool> ResponsavelAtivoAsync(long idUsuario);
    Task<long> CriarAsync(DepartamentoDadosInput dados, long idUsuarioLogado);
    Task<bool> EditarAsync(long id, DepartamentoDadosInput dados, long idUsuarioLogado);
    Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado);
}
