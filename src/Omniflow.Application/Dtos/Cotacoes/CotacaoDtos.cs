namespace Omniflow.Application.Dtos.Cotacoes;

public class CotacaoDto
{
    public long Id { get; init; }
    public long IdSolicitacao { get; init; }
    public long IdFornecedor { get; init; }
    public string Fornecedor { get; init; } = "";
    public string? CondicaoPagamento { get; init; }
    public string? FormaPagamento { get; init; }
    public int? PrazoEntregaDias { get; init; }
    public DateTime? Validade { get; init; }
    public decimal ValorSubtotal { get; init; }
    public decimal ValorDesconto { get; init; }
    public decimal ValorFrete { get; init; }
    public decimal ValorTotal { get; init; }
    public string? Observacao { get; init; }
    public DateTime DataCriacao { get; init; }
    public bool Completa { get; set; }
    public bool MenorValor { get; set; }
    public List<CotacaoItemDto> Itens { get; set; } = [];
}

public class CotacaoItemDto
{
    public long Id { get; init; }
    public long IdCotacao { get; init; }
    public long IdSolicitacaoItem { get; init; }
    public int Sequencia { get; init; }
    public string Descricao { get; init; } = "";
    public decimal QuantidadeSolicitada { get; init; }
    public string Unidade { get; init; } = "";
    public bool Disponivel { get; init; }
    public decimal Quantidade { get; init; }
    public decimal ValorUnitario { get; init; }
    public decimal ValorDesconto { get; init; }
    public decimal ValorTotal { get; init; }
    public string? MarcaModelo { get; init; }
    public string? Observacao { get; init; }
}

public record CotacaoItemInput(
    long IdSolicitacaoItem,
    bool Disponivel,
    decimal Quantidade,
    decimal ValorUnitario,
    decimal ValorDesconto,
    string? MarcaModelo,
    string? Observacao);

public record CotacaoDadosInput(
    long IdFornecedor,
    string? CondicaoPagamento,
    string? FormaPagamento,
    int? PrazoEntregaDias,
    DateTime? Validade,
    decimal ValorFrete,
    decimal ValorDesconto,
    string? Observacao,
    List<CotacaoItemInput> Itens);

public record CotacaoItemCalculado(
    long IdSolicitacaoItem,
    bool Disponivel,
    decimal Quantidade,
    decimal ValorUnitario,
    decimal ValorDesconto,
    decimal ValorTotal,
    string? MarcaModelo,
    string? Observacao);

public record CotacaoCalculada(CotacaoDadosInput Dados, List<CotacaoItemCalculado> Itens, decimal ValorSubtotal, decimal ValorTotal);

public record CotacaoCriadaDto(long Id, decimal ValorTotal);

public record CompradorDto(long Id, string Nome, long[] Filiais);
