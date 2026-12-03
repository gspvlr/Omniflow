namespace Omniflow.Domain.Insignias;

public sealed record DiaCheckIn(DateTime Dia, string Situacao);

public sealed record StatusCheckIn(bool FeitoHoje, bool Disponivel, string? Motivo, int Sequencia, IReadOnlyList<DiaCheckIn> Semana, string? Proxima, int? Faltam, int Novas = 0,
    IReadOnlyList<FeriadoDia>? Feriados = null, string? Folga = null);

public static class SequenciaCheckIn
{
    public static readonly (string Chave, int Dias)[] Serie =
        [("checkin-semana", 5), ("checkin-mes", 20), ("checkin-cem", 100), ("checkin-ano", 220)];

    public static bool Util(DateTime d, IReadOnlyDictionary<DateTime, string> feriados) =>
        d.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday) && !feriados.ContainsKey(d);

    private static DateTime Segunda(DateTime d) => d.Date.AddDays(-(((int)d.DayOfWeek + 6) % 7));

    public static StatusCheckIn Calcular(IReadOnlySet<DateTime> feitos, DateTime agora, IReadOnlyList<(string Chave, int Dias)> serie,
        IReadOnlyDictionary<DateTime, string>? feriados = null)
    {
        var folgas = feriados ?? new Dictionary<DateTime, string>();
        bool Util(DateTime d) => SequenciaCheckIn.Util(d, folgas);

        var hoje = agora.Date;
        var feitoHoje = feitos.Contains(hoje);
        var sequencia = 0;
        var semanasComEscudo = new HashSet<DateTime>();
        var escudos = new HashSet<DateTime>();
        DateTime? maisAntigo = null;
        for (var d = hoje; d > hoje.AddDays(-400); d = d.AddDays(-1))
        {
            if (feitos.Contains(d)) { sequencia++; maisAntigo = d; continue; }
            if (!Util(d) || d == hoje) continue;
            if (semanasComEscudo.Add(Segunda(d))) { escudos.Add(d); continue; }
            break;
        }

        escudos.RemoveWhere(e => maisAntigo is null || e < maisAntigo);

        var segunda = Segunda(hoje);
        var semana = Enumerable.Range(0, 7).Select(i =>
        {
            var d = segunda.AddDays(i);
            var situacao = feitos.Contains(d) ? (Util(d) ? "feito" : "bonus")
                : folgas.ContainsKey(d) ? "feriado"
                : d > hoje || !Util(d) ? "livre"
                : d == hoje ? "hoje"
                : escudos.Contains(d) ? "escudo"
                : "perdido";
            return new DiaCheckIn(d, situacao);
        }).ToList();

        string? motivo = agora.Hour < 6 || agora.Hour >= 20 ? "O check-in vale das 6h às 20h." : null;
        string? folga = Util(hoje) ? null : folgas.TryGetValue(hoje, out var nome) ? nome : "Fim de semana";

        var fimDoMes = new DateTime(hoje.Year, hoje.Month, 1).AddMonths(1);
        var lista = folgas.Where(f => f.Key > hoje.AddDays(-400) && f.Key < fimDoMes).OrderBy(f => f.Key).Select(f => new FeriadoDia(f.Key, f.Value)).ToList();

        var proxima = serie.FirstOrDefault(s => s.Dias > sequencia);
        return new StatusCheckIn(feitoHoje, !feitoHoje && motivo is null, motivo, sequencia, semana,
            proxima.Chave, proxima.Chave is null ? null : proxima.Dias - sequencia, 0, lista, folga);
    }
}
