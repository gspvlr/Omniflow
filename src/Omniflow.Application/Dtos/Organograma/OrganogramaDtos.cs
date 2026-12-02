namespace Omniflow.Application.Dtos.Organograma;

public class ColaboradorDto
{
    public long Id { get; init; }
    public long? IdChefe { get; init; }
    public string Nome { get; init; } = "";
    public string? Cargo { get; init; }
    public bool EGestor { get; init; }
    public string? Filial { get; init; }
    public string? Departamento { get; init; }
    public string? Email { get; init; }
    public DateTime? DataAdmissao { get; init; }
    public string? Foto { get; init; }
}

public class AlcadaColaboradorDto
{
    public long IdUsuario { get; init; }
    public string Departamento { get; init; } = "";
    public string Filial { get; init; } = "";
    public decimal Valor { get; init; }
}

public record OrganogramaDto(long IdUsuario, IEnumerable<ColaboradorDto> Colaboradores, IEnumerable<AlcadaColaboradorDto>? Alcadas);
