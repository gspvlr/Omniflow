using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Dtos.Usuarios;

namespace Omniflow.Application.Dtos.Permissoes;

public class ModuloCatalogoDto
{
    public long Id { get; init; }
    public string Descricao { get; init; } = "";
    public string Grupo { get; init; } = "";
    public int Ordem { get; init; }
    public bool Menu { get; init; }
}

public class FuncaoCatalogoDto
{
    public long Id { get; init; }
    public long IdModulo { get; init; }
    public string Descricao { get; init; } = "";
    public string? Detalhe { get; init; }
}

public record CatalogoPermissoesDto(IEnumerable<ModuloCatalogoDto> Modulos, IEnumerable<FuncaoCatalogoDto> Funcoes, IEnumerable<OpcaoDto> Filiais, IEnumerable<long> FiliaisEditaveis);

public record FuncaoUsuarioDto(long IdUsuario, long IdFuncao);

public record PermissoesUsuarioDto(List<PermissaoInput> Modulos, List<long> Funcoes);

public record CopiarPermissoesInput(long IdOrigem, List<long> Destinos, bool Somar);

public record PermissoesEmMassaInput(List<long> Usuarios, List<long> Modulos, List<long> Filiais, List<long> Funcoes, bool Liberar);
