using Omniflow.Application.Dtos.Geral;

namespace Omniflow.Application.Dtos.Usuarios;

public class UsuarioResumoDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string Login { get; init; } = "";
    public string Email { get; init; } = "";
    public string? Cpf { get; init; }
    public string? Cargo { get; init; }
    public long? IdDepartamento { get; init; }
    public string? Departamento { get; init; }
    public long? IdFilial { get; init; }
    public string? Filial { get; init; }
    public long? IdGestor { get; init; }
    public string? Gestor { get; init; }
    public bool EGestor { get; init; }
    public bool Ativo { get; init; }
    public DateTime? DataAdmissao { get; init; }
    public DateTime? UltimoAcesso { get; init; }
}

public class UsuarioDto : UsuarioResumoDto
{
    public string? Matricula { get; init; }
    public string? Telefone { get; init; }
    public string? Celular { get; init; }
    public long? IdSupervisor { get; init; }
    public string? Supervisor { get; init; }
    public DateTime DataCriacao { get; init; }
    public List<PermissaoInput> Permissoes { get; set; } = [];
}

public record PermissaoInput(long IdFilial, long IdModulo);

public record UsuarioDadosInput(
    string Nome,
    string Cpf,
    string Email,
    string Login,
    string? Matricula,
    string? Telefone,
    string? Celular,
    string? Cargo,
    DateTime? DataAdmissao,
    long IdDepartamento,
    long IdFilial,
    long? IdGestor,
    long? IdSupervisor,
    bool EGestor,
    List<PermissaoInput> Permissoes);

public record UsuarioCriadoDto(long Id, bool EmailEnviado);

public record ConviteDto(bool EmailEnviado);

public class ModuloDto
{
    public long Id { get; init; }
    public string Descricao { get; init; } = "";
    public string Grupo { get; init; } = "";
}

public record ApoioUsuariosDto(
    IEnumerable<OpcaoDto> Filiais,
    IEnumerable<OpcaoDto> Departamentos,
    IEnumerable<ModuloDto> Modulos,
    IEnumerable<OpcaoDto> Gestores,
    IEnumerable<string> Cargos);
