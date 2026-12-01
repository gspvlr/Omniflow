using Omniflow.Application.Dtos.Solicitacoes;

namespace Omniflow.Application.Interfaces.Solicitacoes;

public interface IConversasRepository
{
    Task<IEnumerable<ParticipanteDto>> ListarParticipantesAsync(long idSolicitacao);
    Task<IEnumerable<MensagemDto>> ListarMensagensAsync(long idSolicitacao, long depois);
    Task<long> EnviarAsync(long idSolicitacao, long idUsuario, string texto, IReadOnlyCollection<long> mencionados, AnexoDto? anexo = null);
    Task<AnexoDto?> ObterAnexoAsync(long idSolicitacao, long idMensagem);
    Task<IEnumerable<MencaoDto>> ListarMencoesAsync(long idSolicitacao, long depois);
    Task<IEnumerable<ReacaoDto>> ListarReacoesAsync(long idSolicitacao);
    Task<bool> ReagirAsync(long idSolicitacao, long idMensagem, long idUsuario, string emoji);
    Task MarcarLidasAsync(long idSolicitacao, long idUsuario, long ateId);
    Task<IEnumerable<NaoLidasDto>> ContarNaoLidasAsync(long idUsuario);
}
