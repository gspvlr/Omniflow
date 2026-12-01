namespace Omniflow.Application.Interfaces.Preferencias;

public interface IPreferenciasRepository
{
    Task<string?> ObterAsync(long idUsuario, string chave);
    Task SalvarAsync(long idUsuario, string chave, string valor);
    Task RemoverAsync(long idUsuario, string chave);
}
