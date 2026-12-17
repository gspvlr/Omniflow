using Omniflow.Application.Dtos.Alcadas;
using Omniflow.Application.Dtos.Geral;

namespace Omniflow.Application.Interfaces.Alcadas;

public interface IAlcadasRepository
{
    Task<IEnumerable<AlcadaDto>> ListarAsync(long[] filiais);
    Task<AlcadaDto?> ObterAsync(long id);
    Task<AlcadaReferenciasDto> ConferirReferenciasAsync(long idUsuario, long[] departamentos, long[] filiais);
    Task<bool?> SituacaoDoTrioAsync(long idUsuario, long idDepartamento, long idFilial);
    Task<long> CriarAsync(AlcadaDadosInput dados, long idUsuarioLogado);
    Task<AlcadaLoteDto> CriarEmLoteAsync(AlcadaLoteInput dados, long idUsuarioLogado);
    Task<bool> EditarValorAsync(long id, decimal valor, long idUsuarioLogado);
    Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado);
    Task ExcluirAsync(long id, long idUsuarioLogado);
    Task<IEnumerable<OpcaoDto>> ListarUsuariosAtivosAsync();
    Task<IEnumerable<OpcaoDto>> ListarFiliaisAtivasAsync();
}
