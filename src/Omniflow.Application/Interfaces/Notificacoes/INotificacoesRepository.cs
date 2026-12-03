using Omniflow.Application.Dtos.Notificacoes;

namespace Omniflow.Application.Interfaces.Notificacoes;

public interface INotificacoesRepository
{
    Task<IEnumerable<NotificacaoDto>> ListarAsync(long idUsuario, int limite);
    Task MarcarLidaAsync(long idUsuario, long id);
    Task MarcarTodasLidasAsync(long idUsuario);
}
