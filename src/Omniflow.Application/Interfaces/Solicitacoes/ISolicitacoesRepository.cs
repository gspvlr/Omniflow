using Omniflow.Application.Dtos.Solicitacoes;

namespace Omniflow.Application.Interfaces.Solicitacoes;

public interface ISolicitacoesRepository
{
    Task<SolicitacaoCriadaDto> CriarAsync(SolicitacaoDadosInput dados, long idUsuario);
    Task<SolicitacaoDto?> ObterAsync(long id);
    Task<IEnumerable<SolicitacaoResumoDto>> ListarDoSolicitanteAsync(long idUsuario, char? situacao, bool todasQueVe = false);
    Task<IEnumerable<SolicitacaoResumoDto>> ListarFilaCotacaoAsync(long idUsuario);
    Task<bool> EhAprovadorAsync(long id, long idUsuario);
    Task<bool> EnviarAsync(long id, long idUsuario);
    Task<bool> CancelarAsync(long id, char situacaoAtual, string motivo, long idUsuario);
    Task<bool> AssumirAsync(long id, long idUsuario);
    Task<bool> DevolverAsync(long id, string motivo, long idUsuario);
    Task<bool> RedistribuirAsync(long id, char situacaoAtual, long? idCompradorAtual, long idComprador, long idUsuario);
    Task<bool> EnviarPropostasAsync(long id, long idUsuario);
    Task<bool> PedirCotacoesAsync(long id, string motivo, long idUsuario);
    Task<bool> ReabrirAsync(long id, long idUsuario);
    Task<IEnumerable<HistoricoDto>> ListarHistoricoAsync(long id);
}
