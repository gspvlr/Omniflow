using Omniflow.Application.Dtos.Cotacoes;

namespace Omniflow.Application.Interfaces.Cotacoes;

public interface ICotacoesRepository
{
    Task<bool> FornecedorAtivoAsync(long idFornecedor);
    Task<long?> ObterIdPorFornecedorAsync(long idSolicitacao, long idFornecedor);
    Task<CotacaoDto?> ObterAsync(long idCotacao);
    Task<List<CotacaoDto>> ListarDaSolicitacaoAsync(long idSolicitacao);
    Task<long?> CriarAsync(long idSolicitacao, CotacaoCalculada proposta, long idUsuario);
    Task<bool> EditarAsync(long idCotacao, long idSolicitacao, CotacaoCalculada proposta, long idUsuario);
    Task<bool> ExcluirAsync(long idCotacao, long idSolicitacao, long idUsuario);
}
