using Omniflow.Application.Dtos.Aprovacoes;

namespace Omniflow.Application.Interfaces.Aprovacoes;

public interface IAprovacoesRepository
{
    Task<IEnumerable<AprovadorElegivelDto>> ListarElegiveisAsync(long idDepartamento, long idFilial, decimal valor, long idSolicitante);
    Task<decimal?> ObterAlcadaSuficienteAsync(long idUsuario, long idDepartamento, long idFilial, decimal valor);
    Task<bool> EhSuperiorAsync(long idUsuario, long idAprovador);
    Task<AprovacaoDto?> ObterPendenteAsync(long idSolicitacao);
    Task<List<AprovacaoDto>> ListarRotaAsync(long idSolicitacao);
    Task<IEnumerable<AprovacaoPendenteDto>> ListarPendentesAsync(long idUsuario);
    Task<IEnumerable<AprovacaoGeralDto>> ListarGeralAsync(long idUsuario);
    Task<bool> EnviarParaAprovacaoAsync(EnvioAprovacao envio, long idUsuario);
    Task<bool> DecidirAsync(Decisao decisao, long idUsuario);
    Task<bool> PuxarDeVoltaAsync(long idSolicitacao, long idUsuario);
}
