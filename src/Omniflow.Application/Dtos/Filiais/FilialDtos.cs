namespace Omniflow.Application.Dtos.Filiais;

public class FilialDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string RazaoSocial { get; init; } = "";
    public string Cnpj { get; init; } = "";
    public string? EmailNf { get; init; }
    public string? Endereco { get; init; }
    public string? InscricaoEstadual { get; init; }
    public string? Telefone { get; init; }
    public string? Cep { get; init; }
    public string? Logradouro { get; init; }
    public string? Numero { get; init; }
    public string? Complemento { get; init; }
    public string? Bairro { get; init; }
    public string? Cidade { get; init; }
    public string? Uf { get; init; }
    public string? InstrucoesEntrega { get; init; }
    public decimal? OrcamentoMensal { get; init; }
    public bool Ativo { get; init; }
    public DateTime DataCriacao { get; init; }
}

public record FilialDadosInput(
    string Nome,
    string RazaoSocial,
    string Cnpj,
    string? EmailNf,
    string? Endereco,
    string? InscricaoEstadual,
    string? Telefone,
    string? Cep,
    string? Logradouro,
    string? Numero,
    string? Complemento,
    string? Bairro,
    string? Cidade,
    string? Uf,
    string? InstrucoesEntrega,
    decimal? OrcamentoMensal = null);
