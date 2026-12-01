using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Dtos.Solicitacoes;

namespace Omniflow.Application.Interfaces.Ordens;

public interface IOrdensRepository
{
    Task<OrdemCriadaDto?> EmitirAsync(long idSolicitacao, DateTime? previsaoEntrega, string? observacao, long idUsuario);
    Task<OrdemDto?> ObterAsync(long id);
    Task<IEnumerable<OrdemResumoDto>> ListarAsync(long idUsuario, char? situacao);
    Task<bool> EditarAsync(long id, OrdemDadosInput dados, decimal valorTotal, long idUsuario);
    Task<bool> RevisarAsync(long id, OrdemDadosInput dados, decimal valorTotal, EnvioRevisao envio, long idUsuario);
    Task<RevisaoOrdemDto?> ObterRevisaoPendenteAsync(long idOrdem);
    Task<bool> DecidirRevisaoAsync(DecisaoRevisao decisao, long idUsuario);
    Task<IEnumerable<RevisaoPendenteDto>> ListarRevisoesPendentesAsync(long idUsuario);
    Task<bool> EnviarAsync(long id, char situacaoAtual, string tokenHash, string email, DateTime expiraEm, long idUsuario, string detalhes);
    Task<IEnumerable<HistoricoDto>> ListarHistoricoAsync(long id);
    Task<bool> AceitarDivergenciaAsync(long id, long idUsuario);
    Task<bool> ReceberAsync(long id, long idUsuario);
    Task<bool> CancelarAsync(long id, char situacaoAtual, string motivo, long idUsuario);
    Task<LinkFornecedorInfo?> ObterLinkAsync(string tokenHash);
    Task RegistrarAcessoAsync(long idLink);
    Task<OrdemPublicaDto?> ObterPublicaAsync(long idOrdem);
    Task<bool> ResponderAsync(long idLink, long idOrdem, char situacao, RespostaFornecedorInput resposta, string? ip);
}
