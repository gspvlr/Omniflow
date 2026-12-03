namespace Omniflow.Domain.Insignias;

public static class InsigniasDoMes
{
    public const string Ano = "ano-completo";

    private static readonly string[] Siglas = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

    public static string Chave(int mes) => "mes-" + Siglas[mes - 1];

    private static Insignia Mes(string sigla, string nome, string frase, string[] icone) =>
        new("mes-" + sigla, nome + " completo", "uso", "rara", "A", "apurada", [1, 2, 3], "vezes",
            $"Check-in em todos os dias úteis de {nome.ToLowerInvariant()}. Feriado e fim de semana não contam.",
            "Fechar o mesmo mês de novo sobe o nível: 1ª vez bronze, 2ª prata, 3ª ouro.",
            ["Faça o check-in em todos os dias úteis do mês."], null, null, icone, null, "v", frase, []);

    public static readonly IReadOnlyList<Insignia> Todas =
    [
        Mes("jan", "Janeiro", "O ano começa com quem aparece no primeiro dia.", ["M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0", "M12 2v2", "M12 20v2", "m4.93 4.93 1.41 1.41", "m17.66 17.66 1.41 1.41", "M2 12h2", "M20 12h2", "m6.34 17.66-1.41 1.41", "m19.07 4.93-1.41 1.41"]),
        Mes("fev", "Fevereiro", "Mês curto, presença inteira.", ["M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1", "M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1", "M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"]),
        Mes("mar", "Março", "Chuva de março não segura quem tem compromisso.", ["M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242", "M16 14v6", "M8 14v6", "M12 16v6"]),
        Mes("abr", "Abril", "As folhas caem, a sequência fica.", ["M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z", "M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"]),
        Mes("mai", "Maio", "No mês do trabalho, presença todo dia.", ["M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"]),
        Mes("jun", "Junho", "Fogueira acesa o mês inteiro.", ["M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"]),
        Mes("jul", "Julho", "Frio lá fora, constância aqui dentro.", ["M2 12L22 12", "M12 2L12 22", "m20 16-4-4 4-4", "m4 8 4 4-4 4", "m16 4-4 4-4-4", "m8 20 4-4 4 4"]),
        Mes("ago", "Agosto", "Nem o vento de agosto mudou sua rota.", ["M12.8 19.6A2 2 0 1 0 14 16H2", "M17.5 8a2.5 2.5 0 1 1 2 4H2", "M9.8 4.4A2 2 0 1 1 11 8H2"]),
        Mes("set", "Setembro", "A primavera chegou e você já estava aqui.", ["M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1", "M10 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M12 10v12", "M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5Z", "M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5Z"]),
        Mes("out", "Outubro", "O que é regado todo dia cresce.", ["M7 20h10", "M10 20c5.5-2.5.8-6.4 3-10", "M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z", "M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"]),
        Mes("nov", "Novembro", "Reta final do ano, passo firme.", ["M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z", "M4 22L4 15"]),
        Mes("dez", "Dezembro", "Fechou o ano do jeito certo.", ["M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"]),
        new(Ano, "Ano completo", "uso", "unica", "A", "apurada", null, null,
            "Check-in em todos os dias úteis do ano. Feriado e fim de semana não contam.",
            "Um ano inteiro sem faltar a nenhum dia útil é raro de verdade.",
            ["Feche os 12 meses do ano."], null, null,
            ["M8 2v4", "M16 2v4", "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2z", "M3 10h18", "m9 16 2 2 4-4"], null, "s", "Doze meses, nenhum dia útil de fora.", [])

    ];

    public static IEnumerable<(string Chave, string Periodo, DateTime Em)> Completos(IReadOnlySet<DateTime> feitos, IReadOnlyDictionary<DateTime, string> feriados, DateTime agora)
    {
        var hoje = agora.Date;
        var mesAtual = new DateTime(hoje.Year, hoje.Month, 1);
        var fechados = new HashSet<DateTime>();
        var ultimoDoAno = new Dictionary<int, DateTime>();
        for (var mes = mesAtual.AddMonths(-13); mes < mesAtual; mes = mes.AddMonths(1))
        {
            if (mes < hoje.AddDays(-400)) continue;
            var uteis = Enumerable.Range(0, DateTime.DaysInMonth(mes.Year, mes.Month)).Select(i => mes.AddDays(i)).Where(d => SequenciaCheckIn.Util(d, feriados)).ToList();
            if (uteis.Count == 0 || !uteis.All(feitos.Contains)) continue;
            fechados.Add(mes);
            ultimoDoAno[mes.Year] = uteis[^1];
            yield return (Chave(mes.Month), mes.ToString("yyyy-MM"), uteis[^1]);
        }

        var ano = hoje.Year - 1;
        if (Enumerable.Range(1, 12).All(m => fechados.Contains(new DateTime(ano, m, 1))))
            yield return (Ano, ano.ToString(), ultimoDoAno[ano]);
    }
}
