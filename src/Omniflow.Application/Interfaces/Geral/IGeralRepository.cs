using Omniflow.Application.Dtos.Geral;

namespace Omniflow.Application.Interfaces.Geral;

public interface IGeralRepository
{
    Task<int> ContarTabelasAsync();
    Task<bool> PossuiModuloAsync(long idUsuario, long idFilial, long idModulo);
    Task<bool> PossuiModuloEmAlgumaFilialAsync(long idUsuario, long idModulo);
    Task<bool> PossuiFuncaoAsync(long idUsuario, long idFuncao);
    Task<IEnumerable<DepartamentoOpcaoDto>> ListarDepartamentosAsync();
    Task<IEnumerable<OpcaoDto>> ListarCategoriasAsync();
    Task<IEnumerable<UsuarioOpcaoDto>> ListarUsuariosAsync();
    Task<IEnumerable<Dtos.Cotacoes.CompradorDto>> ListarCompradoresAsync(long idUsuario);
    Task<IEnumerable<OpcaoDto>> ListarFiliaisDoModuloAsync(long idUsuario, long idModulo);
    Task<IEnumerable<long>> IdsFiliaisDoModuloAsync(long idUsuario, long idModulo);
    Task<IEnumerable<FornecedorOpcaoDto>> BuscarFornecedoresAsync(string? busca);
    Task<FichaUsuarioDto?> FichaUsuarioAsync(long id);
    Task<FichaDepartamentoDto?> FichaDepartamentoAsync(long id);
    Task<FichaFilialDto?> FichaFilialAsync(long id);
    Task<(long UsuarioHoje, long Total)> UsoAnexosAsync(long idUsuario);
}
