using Omniflow.Application.Dtos.Geral;

namespace Omniflow.Application.Dtos.Painel;

public class PainelSolicitacaoDto
{
    public long Id { get; init; }
    public long Numero { get; init; }
    public string Titulo { get; init; } = "";
    public string Situacao { get; init; } = "";
    public string Prioridade { get; init; } = "";
    public long IdFilial { get; init; }
    public string Filial { get; init; } = "";
    public long IdDepartamento { get; init; }
    public string Departamento { get; init; } = "";
    public long IdSolicitante { get; init; }
    public string Solicitante { get; init; } = "";
    public long? IdComprador { get; init; }
    public string? Comprador { get; init; }
    public long? IdCategoria { get; init; }
    public DateTime DataCriacao { get; init; }
    public DateTime? DataEnvio { get; init; }
    public DateTime? DataAssumida { get; init; }
    public DateTime? DataPropostas { get; init; }
    public DateTime? DataEnvioAprovacao { get; init; }
    public DateTime? DataDecisao { get; init; }
    public DateTime? DataConclusao { get; init; }
    public DateTime? DataEtapa { get; init; }
    public int Reprovacoes { get; init; }
    public int QuantidadePropostas { get; init; }
    public decimal? ValorEscolhido { get; init; }
    public decimal? MaiorProposta { get; init; }
    public decimal? MediaPropostas { get; init; }
    public long? IdOrdem { get; init; }
    public long? NumeroOrdem { get; init; }
    public string? SituacaoOrdem { get; init; }
    public long? IdFornecedor { get; init; }
    public string? Fornecedor { get; init; }
    public decimal? ValorOrdem { get; init; }
    public DateTime? DataEmissao { get; init; }
    public DateTime? DataRecebimento { get; init; }
}

public class PainelItemDto
{
    public long IdSolicitacao { get; init; }
    public long? IdCategoria { get; init; }
    public decimal Valor { get; init; }
}

public class OrcamentoDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public decimal? OrcamentoMensal { get; init; }
}

public record PainelDto(
    bool Diretoria,
    IEnumerable<PainelSolicitacaoDto> Solicitacoes,
    IEnumerable<PainelItemDto> Itens,
    IEnumerable<OrcamentoDto> Filiais,
    IEnumerable<OrcamentoDto> Departamentos,
    IEnumerable<OpcaoDto> Categorias);
