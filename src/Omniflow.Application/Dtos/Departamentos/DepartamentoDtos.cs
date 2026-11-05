namespace Omniflow.Application.Dtos.Departamentos;

public class DepartamentoDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public bool Ativo { get; init; }
    public DateTime DataCriacao { get; init; }
}

public record DepartamentoDadosInput(string Nome);
