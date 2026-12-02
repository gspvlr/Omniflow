namespace Omniflow.Application.Dtos.Auth;

public class UsuarioCredencialDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string Email { get; init; } = "";
    public string SenhaHash { get; init; } = "";
    public bool TrocarSenha { get; init; }
    public Guid Carimbo { get; init; }
}

public record UsuarioAutenticadoDto(long Id, string Nome, bool TrocarSenha, Guid Carimbo);

public class TokenSenhaInfo
{
    public long Id { get; init; }
    public long IdUsuario { get; init; }
    public string Nome { get; init; } = "";
    public char Finalidade { get; init; }
    public DateTime ExpiraEm { get; init; }
    public DateTime? UsadoEm { get; init; }
}

public record TokenSenhaDto(string Nome, char Finalidade);

public record LoginRespostaDto(string Token, DateTime ExpiraEm, string Nome, bool TrocarSenha);

public class UsuarioLogadoDto
{
    public long Id { get; init; }
    public string Nome { get; init; } = "";
    public string Email { get; init; } = "";
    public string Login { get; init; } = "";
    public bool TrocarSenha { get; init; }
    public long? IdDepartamento { get; init; }
    public long? IdFilial { get; init; }
    public string? Foto { get; init; }
    public List<PermissaoDto> Permissoes { get; set; } = [];
    public List<long> Funcoes { get; set; } = [];
}

public class PermissaoDto
{
    public long IdFilial { get; init; }
    public string Filial { get; init; } = "";
    public long IdModulo { get; init; }
    public string Modulo { get; init; } = "";
    public string Grupo { get; init; } = "";
    public int Ordem { get; init; }
    public string? Icone { get; init; }
    public string Url { get; init; } = "";
    public bool Menu { get; init; } = true;
    public string? Pasta { get; init; }
}
