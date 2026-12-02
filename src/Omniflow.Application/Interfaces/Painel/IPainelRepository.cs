using Omniflow.Application.Dtos.Painel;

namespace Omniflow.Application.Interfaces.Painel;

public interface IPainelRepository
{
    Task<IEnumerable<PainelSolicitacaoDto>> ListarSolicitacoesAsync(IEnumerable<long> filiais, DateTime desde);
    Task<IEnumerable<PainelItemDto>> ListarItensAsync(IEnumerable<long> filiais, DateTime desde);
    Task<IEnumerable<OrcamentoDto>> ListarFiliaisAsync(IEnumerable<long> filiais);
    Task<IEnumerable<OrcamentoDto>> ListarDepartamentosAsync();
}
