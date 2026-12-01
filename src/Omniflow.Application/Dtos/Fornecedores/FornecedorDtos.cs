namespace Omniflow.Application.Dtos.Fornecedores;

public class FornecedorDto
{
    public long Id { get; init; }
    public string RazaoSocial { get; init; } = "";
    public string? NomeFantasia { get; init; }
    public string Documento { get; init; } = "";
    public string? Email { get; init; }
    public string? Telefone { get; init; }
    public string? Contato { get; init; }
    public string? InscricaoEstadual { get; init; }
    public string? Cep { get; init; }
    public string? Logradouro { get; init; }
    public string? Numero { get; init; }
    public string? Complemento { get; init; }
    public string? Bairro { get; init; }
    public string? Cidade { get; init; }
    public string? Uf { get; init; }
    public string? Categoria { get; init; }
    public string? CondicaoPagamento { get; init; }
    public int? PrazoEntregaDias { get; init; }
    public string? Observacoes { get; init; }
    public bool Ativo { get; init; }
    public DateTime DataCriacao { get; init; }
}

public record FornecedorDadosInput(
    string RazaoSocial,
    string? NomeFantasia,
    string Documento,
    string? Email,
    string? Telefone,
    string? Contato,
    string? InscricaoEstadual,
    string? Cep,
    string? Logradouro,
    string? Numero,
    string? Complemento,
    string? Bairro,
    string? Cidade,
    string? Uf,
    string? Categoria,
    string? CondicaoPagamento,
    int? PrazoEntregaDias,
    string? Observacoes);
