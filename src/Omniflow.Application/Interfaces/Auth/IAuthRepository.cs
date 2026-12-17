using Omniflow.Application.Dtos.Auth;

namespace Omniflow.Application.Interfaces.Auth;

public interface IAuthRepository
{
    Task<UsuarioCredencialDto?> ObterCredencialPorLoginAsync(string login);
    Task<UsuarioCredencialDto?> ObterCredencialPorIdAsync(long idUsuario);
    Task<UsuarioCredencialDto?> ObterCredencialPorLoginOuEmailAsync(string identificacao);
    Task RegistrarAcessoAsync(long idUsuario, string ip);
    Task<DateTime?> BloqueadoAteAsync(long idUsuario, string ip);
    Task RegistrarFalhaAsync(long idUsuario, string ip, int limite, TimeSpan bloqueio);
    Task<bool> SessaoValidaAsync(long idUsuario, Guid carimbo);
    Task<Guid> AlterarSenhaAsync(long idUsuario, string senhaHash);
    Task AtualizarHashSenhaAsync(long idUsuario, string senhaHash);
    Task EncerrarSessaoAsync(long idUsuario);
    Task<UsuarioLogadoDto?> ObterUsuarioLogadoAsync(long idUsuario);
    Task CriarTokenSenhaAsync(long idUsuario, char finalidade, string tokenHash, DateTime expiraEm);
    Task<TokenSenhaInfo?> ObterTokenSenhaAsync(string tokenHash);
    Task<bool> RedefinirSenhaAsync(long idToken, long idUsuario, string senhaHash, string? ip);
}
