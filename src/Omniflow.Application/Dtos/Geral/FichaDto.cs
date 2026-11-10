namespace Omniflow.Application.Dtos.Geral;

public class FichaUsuarioDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string? Cargo { get; init; }
    public string Email { get; init; } = "";
    public string? Telefone { get; init; }
    public string? Celular { get; init; }
    public long? IdDepartamento { get; init; }
    public string? Departamento { get; init; }
    public long? IdFilial { get; init; }
    public string? Filial { get; init; }
    public long? IdGestor { get; init; }
    public string? Gestor { get; init; }
    public string? Foto { get; init; }
}

public class FichaDepartamentoDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string? Sigla { get; init; }
    public string? CentroCusto { get; init; }
    public long? IdResponsavel { get; init; }
    public string? Responsavel { get; init; }
    public IEnumerable<UsuarioOpcaoDto> Equipe { get; set; } = [];
}

public class FichaFilialDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string RazaoSocial { get; init; } = "";
    public string Cnpj { get; init; } = "";
    public string? Telefone { get; init; }
    public string? Logradouro { get; init; }
    public string? Numero { get; init; }
    public string? Bairro { get; init; }
    public string? Cidade { get; init; }
    public string? Uf { get; init; }
    public string? InstrucoesEntrega { get; init; }
}