using Omniflow.Application.Dtos.Geral;

namespace Omniflow.Application.Dtos.Alcadas;

public class AlcadaDto
{
    public long Id { get; init; }
    public long IdUsuario { get; init; }
    public string Usuario { get; init; } = "";
    public string Login { get; init; } = "";
    public string? Cargo { get; init; }
    public long IdDepartamento { get; init; }
    public string Departamento { get; init; } = "";
    public long IdFilial { get; init; }
    public string Filial { get; init; } = "";
    public decimal Valor { get; init; }
    public bool Ativo { get; init; }
    public DateTime DataCriacao { get; init; }
    public DateTime? DataEdicao { get; init; }
}

public record AlcadaDadosInput(long IdUsuario, long IdDepartamento, long IdFilial, decimal Valor);

public record AlcadaValorInput(decimal Valor);

public record AlcadaLoteInput(long IdUsuario, long[] Departamentos, long[] Filiais, decimal Valor, bool Ativo = true, bool Substituir = false);

public record AlcadaLoteDto(int Criadas, int Atualizadas, int Mantidas);

public class AlcadaReferenciasDto
{
    public bool UsuarioAtivo { get; init; }
    public bool DepartamentoAtivo { get; init; }
    public bool FilialAtiva { get; init; }
}

public record ApoioAlcadasDto(
    IEnumerable<OpcaoDto> Usuarios,
    IEnumerable<OpcaoDto> Departamentos,
    IEnumerable<OpcaoDto> Filiais);
