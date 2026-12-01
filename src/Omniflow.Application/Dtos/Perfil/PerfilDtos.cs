namespace Omniflow.Application.Dtos.Perfil;

public class PerfilDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string Login { get; init; } = "";
    public string Email { get; init; } = "";
    public string? Telefone { get; init; }
    public string? Celular { get; init; }
    public string? Cargo { get; init; }
    public string? Matricula { get; init; }
    public string? Departamento { get; init; }
    public string? Filial { get; init; }
    public string? Gestor { get; init; }
    public DateTime? DataAdmissao { get; init; }
    public DateTime? UltimoAcesso { get; init; }
    public DateTime DataCriacao { get; init; }
    public string? Foto { get; init; }
}
