namespace Omniflow.Application.Dtos.Filiais;

public class FilialDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string RazaoSocial { get; init; } = "";
    public string Cnpj { get; init; } = "";
    public string? EmailNf { get; init; }
    public string? Endereco { get; init; }
    public bool Ativo { get; init; }
    public DateTime DataCriacao { get; init; }
}

public record FilialDadosInput(string Nome, string RazaoSocial, string Cnpj, string? EmailNf, string? Endereco);
