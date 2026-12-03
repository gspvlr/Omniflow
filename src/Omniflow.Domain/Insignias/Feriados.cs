namespace Omniflow.Domain.Insignias;

public sealed class RegraFeriado
{
    public string Nome { get; set; } = "";
    public int? Dia { get; set; }
    public int? Mes { get; set; }
    public int? Pascoa { get; set; }
    public int? Ano { get; set; }
}

public sealed record FeriadoDia(DateTime Dia, string Nome);

public static class Feriados
{
    public static DateTime Pascoa(int ano)
    {
        int a = ano % 19, b = ano / 100, c = ano % 100, d = b / 4, e = b % 4, f = (b + 8) / 25, g = (b - f + 1) / 3;
        int h = (19 * a + b - d - g + 15) % 30, i = c / 4, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = (a + 11 * h + 22 * l) / 451;
        var n = h + l - 7 * m + 114;
        return new DateTime(ano, n / 31, n % 31 + 1);
    }

    public static Dictionary<DateTime, string> Datas(IEnumerable<RegraFeriado> regras, int de, int ate)
    {
        var datas = new Dictionary<DateTime, string>();
        for (var ano = de; ano <= ate; ano++)
            foreach (var r in regras)
            {
                if (r.Ano is int so && so != ano) continue;
                var dia = r.Pascoa is int p ? Pascoa(ano).AddDays(p) : new DateTime(ano, r.Mes!.Value, r.Dia!.Value);
                datas.TryAdd(dia, r.Nome);
            }
        return datas;
    }
}
