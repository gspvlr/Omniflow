using Omniflow.Domain.Insignias;

namespace Omniflow.Application.Dtos.Insignias;

public record InsigniaComResumo(Insignia Insignia, int Pessoas, DateTime? Ultima, bool Ligada);
public record CatalogoInsigniasResponse(IReadOnlyList<InsigniaComResumo> Insignias, bool PodeAdministrar);
public record MinhaInsignia(Insignia Insignia, string? Nivel, string? Periodo, DateTime ConcedidaEm, bool Nova);
public record PerfilConquistasResponse(string? Conquistas, IReadOnlyList<PostMuralResponse> Ganhas, string? Capa);

public record PostMuralResponse(long IdUsuario, string NomeUsuario, string Chave, string Nome, string Categoria, string Raridade, string[] Icone, string? IconeTexto, string? Nivel, DateTime ConcedidaEm, bool Eu, string? Foto);
public record ConquistaColaborador(string Chave, string Nome, string Categoria, string Raridade, string Revelacao, string Texto, string[] Passos,
    string? Link, string[] Telas, string[] Icone, string? IconeTexto, int[]? Niveis, string? Nivel, DateTime? ConcedidaEm, decimal? Atual, decimal? Alvo);
public record NovasInsigniasResponse(int Novas);
public record UsoRequest(string Tipo, string? Chave);
public record LigarInsigniaRequest(bool Ligada);
public record ConcederInsigniaRequest(long IdUsuario, string Motivo);

public class ConcessaoInsignia
{
    public long Id { get; set; }
    public long IdUsuario { get; set; }
    public string NomeUsuario { get; set; } = "";
    public string? Foto { get; set; }
    public string Chave { get; set; } = "";
    public string? Nivel { get; set; }
    public string? Periodo { get; set; }
    public string Origem { get; set; } = "A";
    public DateTime ConcedidaEm { get; set; }
    public string? ConcedidaPor { get; set; }
    public string? Motivo { get; set; }
}

public class ResumoInsignia
{
    public string Chave { get; set; } = "";
    public int Pessoas { get; set; }
    public DateTime? Ultima { get; set; }
}

public class MinhaConcessao
{
    public long Id { get; set; }
    public string Chave { get; set; } = "";
    public string? Nivel { get; set; }
    public string? Periodo { get; set; }
    public DateTime ConcedidaEm { get; set; }
    public DateTime? VistoEm { get; set; }
}

public class PostMural
{
    public long IdUsuario { get; set; }
    public string NomeUsuario { get; set; } = "";
    public string? Foto { get; set; }
    public string Chave { get; set; } = "";
    public string? Nivel { get; set; }
    public DateTime ConcedidaEm { get; set; }
}

public class UsuarioInsignia
{
    public long Id { get; set; }
    public string Nome { get; set; } = "";
    public string? Login { get; set; }
}

public static class NivelInsignia
{
    public static readonly string[] Ordem = ["bronze", "prata", "ouro"];

    public static string? Para(int[]? limites, decimal valor)
    {
        if (limites is null) return null;
        string? nivel = null;
        for (var i = 0; i < limites.Length && i < Ordem.Length; i++)
            if (valor >= limites[i]) nivel = Ordem[i];
        return nivel;
    }
}
