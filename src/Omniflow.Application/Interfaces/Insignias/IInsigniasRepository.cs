using Omniflow.Application.Dtos.Insignias;
using Omniflow.Domain.Insignias;

namespace Omniflow.Application.Interfaces.Insignias;

public interface IInsigniasRepository
{
    Task<bool> PodeAdministrar(long idUsuario);
    Task<IReadOnlyList<ResumoInsignia>> Resumo();
    Task<IReadOnlyList<ConcessaoInsignia>> Donos(string chave);
    Task<IReadOnlyList<UsuarioInsignia>> BuscarUsuarios(string termo);
    Task Conceder(string chave, long idUsuario, string motivo, long idAdministrador);
    Task Revogar(long idConcessao, long idAdministrador);
    Task<IReadOnlyList<MinhaConcessao>> Minhas(long idUsuario);
    Task MarcarVistas(long idUsuario);
    Task<bool> RegistrarUso(long idUsuario, string tipo, string? chave);
    Task<StatusCheckIn> CheckIn(long idUsuario, DateTime agora);
    Task<StatusCheckIn> StatusCheckIn(long idUsuario, DateTime agora);
    Task<IReadOnlyList<DateTime>> DiasCheckIn(long idUsuario);
    Task<IReadOnlyList<PostMural>> Mural();
    Task<IReadOnlySet<string>> TelasLiberadas(long idUsuario);
    Task<int> ApurarUsuario(long idUsuario);
    Task<IReadOnlyDictionary<string, decimal>> Progresso(long idUsuario);
    Task<IReadOnlySet<string>> Desligadas();
    Task Ligar(string chave, bool ligada, long idAdministrador);
    Task<int> Apurar();
}
