using Omniflow.Application.Dtos.Perfil;

namespace Omniflow.Application.Interfaces.Perfil;

public interface IPerfilRepository
{
    Task<PerfilDto?> ObterAsync(long idUsuario);
    Task<bool> AlterarContatoAsync(long idUsuario, string? telefone, string? celular);
    Task<bool> AlterarFotoAsync(long idUsuario, string? foto);
}
