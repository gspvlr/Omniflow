using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Dtos.Usuarios;

namespace Omniflow.Application.Interfaces.Usuarios;

public interface IUsuariosRepository
{
    Task<IEnumerable<UsuarioResumoDto>> ListarAsync(long idEditor, long[] filiais);
    Task<UsuarioDto?> ObterAsync(long id);
    Task<string?> CampoEmConflitoAsync(long? id, string cpf, string email, string login);
    Task<bool> CriariaCicloAsync(long idUsuario, long idGestor);
    Task<long> CriarAsync(UsuarioDadosInput dados, string senhaHash, long idUsuarioLogado);
    Task<bool> EditarAsync(long id, UsuarioDadosInput dados, long idUsuarioLogado, bool girarCarimbo = false);
    Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado);
    Task<IEnumerable<OpcaoDto>> ListarFiliaisAsync();
    Task<IEnumerable<ModuloDto>> ListarModulosAsync();
    Task<IEnumerable<OpcaoDto>> ListarGestoresAsync();
    Task<IEnumerable<string>> ListarCargosAsync();
}
