using Omniflow.Application.Dtos.Fornecedores;

namespace Omniflow.Application.Interfaces.Fornecedores;

public interface IFornecedoresRepository
{
    Task<IEnumerable<FornecedorDto>> ListarAsync();
    Task<FornecedorDto?> ObterAsync(long id);
    Task<bool> DocumentoEmUsoAsync(long? id, string documento);
    Task<long> CriarAsync(FornecedorDadosInput dados, long idUsuarioLogado);
    Task<bool> EditarAsync(long id, FornecedorDadosInput dados, long idUsuarioLogado);
    Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado);
}
