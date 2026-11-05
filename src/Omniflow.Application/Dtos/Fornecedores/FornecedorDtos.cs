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
    public bool Ativo { get; init; }
    public DateTime DataCriacao { get; init; }
}

public record FornecedorDadosInput(
    string RazaoSocial,
    string? NomeFantasia,
    string Documento,
    string? Email,
    string? Telefone,
    string? Contato);
