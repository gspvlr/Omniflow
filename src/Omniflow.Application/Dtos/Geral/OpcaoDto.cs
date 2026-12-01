namespace Omniflow.Application.Dtos.Geral;

public class OpcaoDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
}

public class UsuarioOpcaoDto : OpcaoDto
{
    public string Login { get; init; } = "";
    public string? Cargo { get; init; }
}
