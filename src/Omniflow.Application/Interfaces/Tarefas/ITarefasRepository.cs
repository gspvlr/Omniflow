using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Dtos.Tarefas;

namespace Omniflow.Application.Interfaces.Tarefas;

public interface ITarefasRepository
{
    Task<IEnumerable<TarefaDto>> ListarAsync(long idUsuario, bool equipe);
    Task<TarefaDto?> ObterVisivelAsync(long id, long idUsuario);
    Task<IEnumerable<OpcaoDto>> EquipeAsync(long idUsuario);
    Task<long> CriarAsync(TarefaDadosInput dados, long idResponsavel, long idCriador);
    Task EditarAsync(long id, TarefaDadosInput dados, long idResponsavel);
    Task ConcluirAsync(long id, bool concluida);
    Task ExcluirAsync(long id);
}
