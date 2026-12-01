using Omniflow.Application.Dtos.Chat;
using Omniflow.Application.Dtos.Solicitacoes;

namespace Omniflow.Application.Interfaces.Chat;

public interface IChatRepository
{
    Task<IEnumerable<ChatResumoDto>> ListarAsync(long idUsuario);
    Task<bool> EhParticipanteAsync(long idChat, long idUsuario);
    Task<long?> ObterDiretaAsync(long idUsuario, long idOutro);
    Task<int> ContarUsuariosAtivosAsync(IReadOnlyCollection<long> ids);
    Task<long> CriarAsync(char tipo, string? nome, long idCriador, IReadOnlyCollection<long> participantes);
    Task<IEnumerable<ParticipanteDto>> ListarParticipantesAsync(long idChat);
    Task<IEnumerable<MensagemDto>> ListarMensagensAsync(long idChat, long depois);
    Task<IEnumerable<MencaoDto>> ListarMencoesAsync(long idChat, long depois);
    Task<IEnumerable<ReacaoDto>> ListarReacoesAsync(long idChat);
    Task<bool> ReagirAsync(long idChat, long idMensagem, long idUsuario, string emoji);
    Task<long> EnviarAsync(long idChat, long idUsuario, string texto, IReadOnlyCollection<long> mencionados, AnexoDto? anexo);
    Task<AnexoDto?> ObterAnexoAsync(long idChat, long idMensagem);
    Task MarcarLidasAsync(long idChat, long idUsuario, long ateId);
}
