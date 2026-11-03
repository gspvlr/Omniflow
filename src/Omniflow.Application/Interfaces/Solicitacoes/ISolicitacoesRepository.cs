using Omniflow.Application.Dtos.Solicitacoes;

namespace Omniflow.Application.Interfaces.Solicitacoes;

public interface ISolicitacoesRepository
{
    Task<SolicitacaoCriadaDto> CriarAsync(SolicitacaoDadosInput dados, long idUsuario);
    Task<bool> EditarAsync(long id, SolicitacaoDadosInput dados, long idUsuario);
    Task<SolicitacaoDto?> ObterAsync(long id);
    Task<IEnumerable<SolicitacaoResumoDto>> ListarDoSolicitanteAsync(long idUsuario, char? situacao);
    Task<bool> EhAprovadorAsync(long id, long idUsuario);
    Task<bool> EnviarAsync(long id, long idUsuario);
    Task<bool> CancelarAsync(long id, char situacaoAtual, string motivo, long idUsuario);
}
