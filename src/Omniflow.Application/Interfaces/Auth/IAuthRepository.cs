using Omniflow.Application.Dtos.Auth;

namespace Omniflow.Application.Interfaces.Auth;

public interface IAuthRepository
{
    Task<UsuarioCredencialDto?> ObterCredencialPorLoginAsync(string login);
    Task<UsuarioCredencialDto?> ObterCredencialPorIdAsync(long idUsuario);
    Task RegistrarAcessoAsync(long idUsuario);
    Task AlterarSenhaAsync(long idUsuario, string senhaHash);
    Task<UsuarioLogadoDto?> ObterUsuarioLogadoAsync(long idUsuario);
}
