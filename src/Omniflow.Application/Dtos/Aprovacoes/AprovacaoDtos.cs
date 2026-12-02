using Omniflow.Application.Dtos.Solicitacoes;

namespace Omniflow.Application.Dtos.Aprovacoes;

public class AprovadorElegivelDto
{
    public long IdUsuario { get; init; }
    public string Nome { get; init; } = "";
    public decimal ValorAlcada { get; init; }
}

public class AprovacaoDto
{
    public long Id { get; init; }
    public long IdSolicitacao { get; init; }
    public long IdCotacao { get; init; }
    public int Nivel { get; init; }
    public long IdAprovador { get; init; }
    public string Aprovador { get; init; } = "";
    public long? IdDecididoPor { get; init; }
    public string? DecididoPor { get; init; }
    public decimal Valor { get; init; }
    public decimal ValorAlcadaSnapshot { get; init; }
    public char Situacao { get; init; }
    public string? Justificativa { get; init; }
    public DateTime DataEnvio { get; init; }
    public DateTime? DataDecisao { get; init; }
}

public class AprovacaoPendenteDto : SolicitacaoResumoDto
{
    public long IdAprovacao { get; init; }
    public decimal Valor { get; init; }
    public string Fornecedor { get; init; } = "";
    public long IdAprovador { get; init; }
    public string Aprovador { get; init; } = "";
    public bool ComoSuperior { get; init; }
    public DateTime DataEnvioAprovacao { get; init; }
}

public class AprovacaoGeralDto : AprovacaoPendenteDto
{
    public char Decisao { get; init; }
    public string? DecididoPor { get; init; }
    public DateTime? DataDecisao { get; init; }
    public string? Justificativa { get; init; }
}

public record EnvioAprovacao(long IdSolicitacao, long IdCotacao, long IdAprovador, decimal Valor, decimal ValorAlcada, string? MotivoEscolha);

public record Decisao(long IdSolicitacao, long IdAprovacao, bool Aprovada, string? Justificativa, long? IdAprovadorSubstituido);
