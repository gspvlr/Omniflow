namespace Omniflow.Application.Dtos.Departamentos;

public class DepartamentoDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string? Sigla { get; init; }
    public string? CentroCusto { get; init; }
    public long? IdResponsavel { get; init; }
    public string? Responsavel { get; init; }
    public decimal? OrcamentoMensal { get; init; }
    public int Pessoas { get; init; }
    public bool Ativo { get; init; }
    public DateTime DataCriacao { get; init; }
}

public record DepartamentoDadosInput(string Nome, string? Sigla, string? CentroCusto, long? IdResponsavel, decimal? OrcamentoMensal);
