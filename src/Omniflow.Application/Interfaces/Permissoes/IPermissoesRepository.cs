using Omniflow.Application.Dtos.Permissoes;

namespace Omniflow.Application.Interfaces.Permissoes;

public interface IPermissoesRepository
{
    Task<IEnumerable<ModuloCatalogoDto>> ListarModulosAsync();
    Task<IEnumerable<FuncaoCatalogoDto>> ListarFuncoesAsync();
    Task<PermissoesUsuarioDto> ObterAsync(long idUsuario);
    Task<IEnumerable<FuncaoUsuarioDto>> ListarFuncoesDeTodosAsync();
    Task SalvarAsync(long idUsuario, PermissoesUsuarioDto permissoes, string detalhes, long idEditor);
}
