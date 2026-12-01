using Omniflow.Application.Dtos.Filiais;

namespace Omniflow.Application.Interfaces.Filiais;

public interface IFiliaisRepository
{
    Task<IEnumerable<FilialDto>> ListarAsync();
    Task<FilialDto?> ObterAsync(long id);
    Task<bool> CnpjEmUsoAsync(long? id, string cnpj);
    Task<long> CriarAsync(FilialDadosInput dados, long idUsuarioLogado);
    Task<bool> EditarAsync(long id, FilialDadosInput dados, long idUsuarioLogado);
    Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado);
}
