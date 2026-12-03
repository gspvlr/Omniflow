using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Insignias;
using Omniflow.Application.Interfaces.Insignias;
using Omniflow.Domain.Insignias;

namespace Omniflow.Infrastructure.Data.Insignias;

public class InsigniasRepository(NpgsqlDataSource dataSource) : IInsigniasRepository
{
    private const long ModuloInsignias = 19;

    private const string Uteis = "(SELECT count(*) FROM generate_series({0}::date + 1, {1}::date, interval '1 day') d WHERE extract(isodow FROM d) < 6)";

    private static readonly string[] Regras =
    [
        """
        WITH u AS (SELECT id, data_admissao FROM ger_usuario WHERE ativo AND data_admissao IS NOT NULL)
        SELECT 'bem-vindo-a-bordo' AS chave, id AS id_usuario, NULL::text AS periodo, 1::numeric AS valor, NULL::timestamptz AS em FROM u WHERE data_admissao >= current_date - 30
        UNION ALL
        SELECT m.chave, u.id, NULL, 1, (u.data_admissao + make_interval(years => m.anos))::timestamptz
          FROM u JOIN (VALUES ('1-ano-de-casa', 1), ('2-anos-de-casa', 2), ('5-anos-de-casa', 5), ('10-anos-de-casa', 10), ('15-anos-de-casa', 15), ('20-anos-de-casa', 20), ('25-anos-de-casa', 25)) AS m(chave, anos)
            ON u.data_admissao + make_interval(years => m.anos) <= current_date
        UNION ALL
        SELECT 'aniversario-de-casa', id, extract(year FROM current_date)::text, 1, NULL FROM u
         WHERE to_char(data_admissao, 'MM-DD') = to_char(current_date, 'MM-DD') AND data_admissao < current_date
        """,
        """
        WITH u AS (SELECT id, foto, ultimo_acesso FROM ger_usuario WHERE ativo),
             f AS (SELECT id_usuario, count(*) AS n FROM ger_usuario_favorito GROUP BY id_usuario),
             p AS (SELECT id_usuario, chave FROM ger_usuario_preferencia WHERE length(btrim(valor)) > 2),
             kit AS (SELECT u.id,
                            (u.foto IS NOT NULL)::int
                          + (EXISTS (SELECT 1 FROM f WHERE f.id_usuario = u.id))::int
                          + (EXISTS (SELECT 1 FROM p WHERE p.id_usuario = u.id AND p.chave = 'menu.v1'))::int
                          + (EXISTS (SELECT 1 FROM p WHERE p.id_usuario = u.id AND p.chave = 'geral.inicial'))::int AS pontos
                       FROM u)
        SELECT 'cara-conhecida' AS chave, id AS id_usuario, NULL::text AS periodo, 1::numeric AS valor, NULL::timestamptz AS em FROM u WHERE foto IS NOT NULL
        UNION ALL SELECT 'primeiro-favorito', f.id_usuario, NULL, 1, NULL FROM f JOIN u ON u.id = f.id_usuario
        UNION ALL SELECT 'cinco-estrelas-no-menu', f.id_usuario, NULL, 1, NULL FROM f JOIN u ON u.id = f.id_usuario WHERE f.n >= 5
        UNION ALL SELECT 'menu-do-meu-jeito', p.id_usuario, NULL, 1, NULL FROM p JOIN u ON u.id = p.id_usuario WHERE p.chave = 'menu.v1'
        UNION ALL SELECT 'minha-pagina-inicial', p.id_usuario, NULL, 1, NULL FROM p JOIN u ON u.id = p.id_usuario WHERE p.chave = 'geral.inicial'
        UNION ALL SELECT 'perfil', u.id, NULL, 1, NULL FROM u WHERE u.foto IS NOT NULL AND EXISTS (SELECT 1 FROM p WHERE p.id_usuario = u.id AND p.chave = 'conta.conquistas')
        UNION ALL SELECT 'senha-propria', u.id, NULL, 1, NULL FROM u
         WHERE EXISTS (SELECT 1 FROM ger_usuario_evento e WHERE e.id_usuario = u.id AND e.tipo = 'SENHA')
            OR EXISTS (SELECT 1 FROM ger_log l WHERE l.id_usuario = u.id AND l.id_registro = u.id AND l.acao = 'SENHA_DEFINIDA')
        UNION ALL SELECT 'primeiro-acesso', id, NULL, 1, ultimo_acesso FROM u WHERE ultimo_acesso IS NOT NULL
        UNION ALL SELECT 'kit-de-boas-vindas', id, NULL, 1, NULL FROM kit WHERE pontos >= 4
        """,
        """
        WITH e AS (SELECT ev.* FROM ger_usuario_evento ev JOIN ger_usuario u ON u.id = ev.id_usuario AND u.ativo),
             dias AS (SELECT id_usuario, date_trunc('month', dia) AS mes, count(DISTINCT dia) AS n FROM e
                       WHERE tipo = 'ACESSO' AND extract(isodow FROM dia) < 6 GROUP BY id_usuario, date_trunc('month', dia))
        SELECT 'primeiro-acesso' AS chave, id_usuario, NULL::text AS periodo, 1::numeric AS valor, NULL::timestamptz AS em FROM e WHERE tipo = 'ACESSO' GROUP BY id_usuario
        UNION ALL SELECT 'ano', id_usuario, NULL, 1, NULL FROM e WHERE tipo = 'ACESSO' GROUP BY id_usuario HAVING min(dia) <= current_date - 365
        UNION ALL SELECT 'presenca', id_usuario, NULL, max(n), NULL FROM dias GROUP BY id_usuario
        UNION ALL SELECT 'explorador', id_usuario, NULL, count(DISTINCT chave), NULL FROM e WHERE tipo = 'TELA' GROUP BY id_usuario
        UNION ALL SELECT 'atalho', id_usuario, NULL, count(*), NULL FROM e WHERE tipo = 'BUSCA' GROUP BY id_usuario
        UNION ALL SELECT 'estilo-proprio', id_usuario, NULL, 1, NULL FROM e WHERE tipo = 'APARENCIA' GROUP BY id_usuario
        UNION ALL SELECT 'leitor-de-paineis', id_usuario, NULL, count(DISTINCT date_trunc('week', dia)), NULL FROM e WHERE tipo = 'TELA' AND chave LIKE '/painel%' GROUP BY id_usuario
        UNION ALL SELECT 'visao', p.id_usuario, NULL, 1, NULL FROM ger_usuario_preferencia p JOIN ger_usuario u ON u.id = p.id_usuario AND u.ativo
         WHERE p.chave = 'painel.v1' AND p.valor LIKE '%"visoes":[{%'
        """,
        """
        WITH eq AS (SELECT g.id AS gestor, count(*) AS membros, count(*) FILTER (WHERE m.foto IS NOT NULL) AS com_foto
                      FROM ger_usuario m JOIN ger_usuario g ON g.id = m.id_gestor AND g.ativo
                     WHERE m.ativo GROUP BY g.id),
             sc AS (SELECT m.id_gestor AS gestor,
                           count(*) FILTER (WHERE s.data_criacao >= now() - interval '30 days') AS recentes,
                           count(*) FILTER (WHERE EXISTS (SELECT 1 FROM cmp_aprovacao a WHERE a.id_solicitacao = s.id AND a.situacao = 'P' AND a.data_envio < now() - interval '3 days')) AS paradas
                      FROM cmp_solicitacao s JOIN ger_usuario m ON m.id = s.id_solicitante AND m.ativo
                     WHERE m.id_gestor IS NOT NULL GROUP BY m.id_gestor)
        SELECT 'time-completo' AS chave, gestor AS id_usuario, NULL::text AS periodo, 1::numeric AS valor, NULL::timestamptz AS em FROM eq WHERE membros >= 2 AND com_foto = membros
        UNION ALL
        SELECT 'coordenador-presente', sc.gestor, NULL, 1, NULL FROM sc JOIN ger_usuario g ON g.id = sc.gestor AND g.ativo WHERE sc.recentes > 0 AND sc.paradas = 0
        """,
        $"""
        WITH oc AS (SELECT o.* FROM cmp_ordem o JOIN ger_usuario u ON u.id = o.id_comprador AND u.ativo WHERE o.situacao <> 'X'),
             cot AS (SELECT id_solicitacao, avg(valor_total) AS media, count(*) AS n FROM cmp_cotacao GROUP BY id_solicitacao),
             anx AS (SELECT DISTINCT o.id FROM oc o
                      WHERE EXISTS (SELECT 1 FROM cmp_anexo a WHERE a.entidade = 'ORDEM' AND a.id_registro = o.id)
                         OR EXISTS (SELECT 1 FROM cmp_anexo a JOIN cmp_cotacao c ON a.entidade = 'COTACAO' AND a.id_registro = c.id WHERE c.id_solicitacao = o.id_solicitacao))
        SELECT 'primeira-oc' AS chave, id_comprador AS id_usuario, NULL::text AS periodo, 1::numeric AS valor, min(data_emissao) AS em FROM oc GROUP BY id_comprador
        UNION ALL
        SELECT 'comprador-de-volume', id_comprador, to_char(data_emissao, 'YYYY'), count(*), NULL FROM oc WHERE situacao = 'R' GROUP BY id_comprador, to_char(data_emissao, 'YYYY')
        UNION ALL
        SELECT 'negociador', o.id_comprador, NULL, 1, NULL FROM oc o JOIN cot c ON c.id_solicitacao = o.id_solicitacao AND c.n > 1
         WHERE o.valor_total <= c.media * 0.95 GROUP BY o.id_comprador HAVING count(*) >= 10
        UNION ALL
        SELECT 'dossie-completo', id_comprador, NULL, count(*), NULL FROM (
          SELECT o.id_comprador FROM oc o LEFT JOIN anx ON anx.id = o.id
           WHERE o.data_emissao >= date_trunc('month', now()) - interval '12 months'
           GROUP BY o.id_comprador, date_trunc('month', o.data_emissao) HAVING count(anx.id) >= 0.9 * count(*)) x
         GROUP BY id_comprador
        UNION ALL
        SELECT 'fornecedor-avisado', id_comprador, NULL, 1, NULL FROM oc WHERE data_envio_fornecedor IS NOT NULL
         GROUP BY id_comprador HAVING count(*) >= 10 AND count(*) FILTER (WHERE {string.Format(Uteis, "data_emissao", "data_envio_fornecedor")} <= 1) >= 0.9 * count(*)
        UNION ALL
        SELECT 'ciclo-fechado', id_comprador, NULL, 1, NULL FROM oc WHERE data_emissao <= now() - interval '30 days'
         GROUP BY id_comprador HAVING count(*) >= 10 AND count(*) FILTER (WHERE situacao = 'R') >= 0.95 * count(*)
        """,
        $"""
        WITH s AS (SELECT s.* FROM cmp_solicitacao s JOIN ger_usuario u ON u.id = s.id_solicitante AND u.ativo WHERE s.data_envio IS NOT NULL),
             dec AS (SELECT s.id, s.id_solicitante, s.id_departamento, max(a.data_decisao) AS em,
                            bool_or(a.situacao = 'A') AS aprovada, bool_or(a.situacao = 'R') AS reprovada
                       FROM cmp_solicitacao s JOIN cmp_aprovacao a ON a.id_solicitacao = s.id AND a.data_decisao IS NOT NULL
                      GROUP BY s.id, s.id_solicitante, s.id_departamento),
             tri AS (SELECT id_departamento, to_char(em, 'YYYY') || '-T' || extract(quarter FROM em) AS periodo, count(*) AS n,
                            count(*) FILTER (WHERE aprovada AND NOT reprovada) AS limpas
                       FROM dec GROUP BY id_departamento, to_char(em, 'YYYY') || '-T' || extract(quarter FROM em))
        SELECT 'oc' AS chave, d.id_solicitante AS id_usuario, NULL::text AS periodo, count(*)::numeric AS valor, NULL::timestamptz AS em
          FROM dec d JOIN ger_usuario u ON u.id = d.id_solicitante AND u.ativo WHERE d.aprovada AND NOT d.reprovada GROUP BY d.id_solicitante
        UNION ALL
        SELECT 'antecedencia', id_solicitante, NULL, 1, NULL FROM s
         GROUP BY id_solicitante HAVING count(*) >= 10 AND count(*) FILTER (WHERE {string.Format(Uteis, "data_envio", "data_necessidade")} >= 3) >= 0.8 * count(*)
        UNION ALL
        SELECT DISTINCT 'equipe-compra-bem', s.id_solicitante, t.periodo, 1::numeric, NULL::timestamptz FROM tri t
          JOIN s ON s.id_departamento = t.id_departamento AND to_char(s.data_envio, 'YYYY') || '-T' || extract(quarter FROM s.data_envio) = t.periodo
         WHERE t.n >= 5 AND t.limpas >= 0.9 * t.n
        """,
        """
        WITH apr AS (SELECT a.*, coalesce(a.id_decidido_por, a.id_aprovador) AS decisor
                       FROM cmp_aprovacao a JOIN cmp_solicitacao s ON s.id = a.id_solicitacao
                       JOIN ger_usuario u ON u.id = coalesce(a.id_decidido_por, a.id_aprovador) AND u.ativo
                      WHERE a.situacao IN ('A', 'R') AND a.data_decisao IS NOT NULL AND coalesce(a.id_decidido_por, a.id_aprovador) <> s.id_solicitante)
        SELECT 'aprovador-agil' AS chave, decisor AS id_usuario, NULL::text AS periodo, count(*)::numeric AS valor, NULL::timestamptz AS em FROM (
          SELECT decisor FROM apr WHERE data_decisao < date_trunc('month', now())
           GROUP BY decisor, date_trunc('month', data_decisao)
          HAVING count(*) >= 5 AND percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM data_decisao - data_envio) / 3600) < 4) m
         GROUP BY decisor
        UNION ALL
        SELECT 'reprovacao-que-ensina', r.decisor, NULL, 1, NULL FROM apr r
         WHERE r.situacao = 'R' AND length(btrim(coalesce(r.justificativa, ''))) >= 30
           AND EXISTS (SELECT 1 FROM cmp_aprovacao ok WHERE ok.id_solicitacao = r.id_solicitacao AND ok.situacao = 'A' AND ok.data_envio > r.data_decisao)
         GROUP BY r.decisor HAVING count(*) >= 10
        UNION ALL
        SELECT 'lider-de-plantao', id_decidido_por, NULL, 1, NULL FROM apr
         WHERE id_decidido_por IS NOT NULL AND id_decidido_por <> id_aprovador GROUP BY id_decidido_por HAVING count(*) >= 5
        """,
    ];

    private sealed class Apurado
    {
        public string Chave { get; set; } = "";
        public long IdUsuario { get; set; }
        public string? Periodo { get; set; }
        public decimal Valor { get; set; }
        public DateTime? Em { get; set; }
    }

    public async Task<bool> PodeAdministrar(long idUsuario)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        return await c.ExecuteScalarAsync<bool>("SELECT EXISTS (SELECT 1 FROM ger_usuario_modulo WHERE id_usuario = @idUsuario AND id_modulo = @modulo)",
            new { idUsuario, modulo = ModuloInsignias });
    }

    public async Task<IReadOnlyList<ResumoInsignia>> Resumo()
    {
        await using var c = await dataSource.OpenConnectionAsync();
        return (await c.QueryAsync<ResumoInsignia>("SELECT chave, count(DISTINCT id_usuario)::int AS pessoas, max(concedida_em) AS ultima FROM ger_usuario_insignia GROUP BY chave")).ToList();
    }

    public async Task<IReadOnlyList<ConcessaoInsignia>> Donos(string chave)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        return (await c.QueryAsync<ConcessaoInsignia>("""
            SELECT gi.id, gi.id_usuario, u.nome AS nome_usuario, u.foto, gi.chave, gi.nivel, gi.periodo, gi.origem, gi.concedida_em, a.nome AS concedida_por, gi.motivo
              FROM ger_usuario_insignia gi
              JOIN ger_usuario u ON u.id = gi.id_usuario
              LEFT JOIN ger_usuario a ON a.id = gi.concedida_por
             WHERE gi.chave = @chave
             ORDER BY gi.concedida_em DESC, gi.id DESC
            """, new { chave })).ToList();
    }

    public async Task<IReadOnlyList<UsuarioInsignia>> BuscarUsuarios(string termo)
    {
        if (string.IsNullOrWhiteSpace(termo) || termo.Trim().Length < 2) return [];
        await using var c = await dataSource.OpenConnectionAsync();
        return (await c.QueryAsync<UsuarioInsignia>("""
            SELECT id, nome, login FROM ger_usuario
             WHERE ativo AND (lower(nome) LIKE lower(@termo) OR lower(login) LIKE lower(@termo))
             ORDER BY nome LIMIT 20
            """, new { termo = "%" + termo.Trim() + "%" })).ToList();
    }

    public async Task Conceder(string chave, long idUsuario, string motivo, long idAdministrador)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        var linhas = await c.ExecuteAsync("""
            INSERT INTO ger_usuario_insignia (id_usuario, chave, origem, concedida_por, motivo)
            VALUES (@idUsuario, @chave, 'M', @idAdministrador, @motivo)
            ON CONFLICT DO NOTHING
            """, new { idUsuario, chave, idAdministrador, motivo });
        if (linhas == 0) throw new Application.Exceptions.RegraNegocioException("Esta pessoa já tem esta insígnia.");
    }

    public async Task Revogar(long idConcessao, long idAdministrador)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        if (await c.ExecuteAsync("DELETE FROM ger_usuario_insignia WHERE id = @idConcessao AND origem = 'M'", new { idConcessao }) == 0)
            throw new Application.Exceptions.RegraNegocioException("Só dá para revogar insígnias concedidas à mão.");
    }

    public async Task<IReadOnlyList<MinhaConcessao>> Minhas(long idUsuario)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        return (await c.QueryAsync<MinhaConcessao>("""
            SELECT id, chave, nivel, periodo, concedida_em, visto_em FROM ger_usuario_insignia
             WHERE id_usuario = @idUsuario ORDER BY concedida_em DESC, id DESC
            """, new { idUsuario })).ToList();
    }

    public async Task MarcarVistas(long idUsuario)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        await c.ExecuteAsync("UPDATE ger_usuario_insignia SET visto_em = now() WHERE id_usuario = @idUsuario AND visto_em IS NULL", new { idUsuario });
    }

    public async Task<bool> RegistrarUso(long idUsuario, string tipo, string? chave)
    {
        chave = string.IsNullOrWhiteSpace(chave) ? "" : chave.Trim()[..Math.Min(150, chave.Trim().Length)];
        await using var c = await dataSource.OpenConnectionAsync();
        return await c.ExecuteAsync("""
            INSERT INTO ger_usuario_evento (id_usuario, tipo, chave) VALUES (@idUsuario, @tipo, @chave) ON CONFLICT DO NOTHING
            """, new { idUsuario, tipo, chave }) > 0;
    }

    public async Task<StatusCheckIn> CheckIn(long idUsuario, DateTime agora)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        await c.ExecuteAsync("""
            INSERT INTO ger_usuario_evento (id_usuario, tipo, chave, dia) VALUES (@idUsuario, 'CHECKIN', '', @dia) ON CONFLICT DO NOTHING
            """, new { idUsuario, dia = agora.Date });
        await ConcederSerieCheckIn(c, idUsuario, agora);
        return await StatusCheckIn(idUsuario, agora);
    }

    public async Task<StatusCheckIn> StatusCheckIn(long idUsuario, DateTime agora)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        return SequenciaCheckIn.Calcular(await DiasCheckIn(c, idUsuario, agora), agora, SequenciaCheckIn.Serie, await FeriadosDoAno(c, agora));
    }

    private static async Task<Dictionary<DateTime, string>> FeriadosDoAno(NpgsqlConnection c, DateTime agora)
    {
        var regras = await c.QueryAsync<RegraFeriado>("SELECT nome, dia::int AS dia, mes::int AS mes, pascoa::int AS pascoa, ano::int AS ano FROM ger_feriado");
        return Feriados.Datas(regras, agora.Year - 2, agora.Year);
    }

    private static async Task<HashSet<DateTime>> DiasCheckIn(NpgsqlConnection c, long idUsuario, DateTime agora) =>
        (await c.QueryAsync<DateTime>("SELECT dia::timestamp FROM ger_usuario_evento WHERE id_usuario = @idUsuario AND tipo = 'CHECKIN' AND dia >= @de",
            new { idUsuario, de = agora.Date.AddDays(-400) })).Select(d => d.Date).ToHashSet();

    private async Task<int> ConcederSerieCheckIn(NpgsqlConnection c, long idUsuario, DateTime agora)
    {
        var desligadas = await Desligadas();
        var feitos = await DiasCheckIn(c, idUsuario, agora);
        var feriados = await FeriadosDoAno(c, agora);
        var status = SequenciaCheckIn.Calcular(feitos, agora, SequenciaCheckIn.Serie, feriados);
        var novas = 0;
        foreach (var (chave, dias) in SequenciaCheckIn.Serie)
            if (status.Sequencia >= dias && !desligadas.Contains(chave) && CatalogoInsignias.PorChave.ContainsKey(chave))
                novas += await Inserir(c, idUsuario, chave, null, null);
        foreach (var (chave, periodo, em) in InsigniasDoMes.Completos(feitos, feriados, agora))
        {
            if (desligadas.Contains(chave)) continue;
            var nivel = chave == InsigniasDoMes.Ano ? null : NivelInsignia.Para([1, 2, 3], 1 + await c.ExecuteScalarAsync<int>(
                "SELECT count(DISTINCT periodo) FROM ger_usuario_insignia WHERE id_usuario = @idUsuario AND chave = @chave AND periodo <> @periodo",
                new { idUsuario, chave, periodo }));
            novas += await Inserir(c, idUsuario, chave, nivel, periodo, em);
        }
        return novas;
    }

    public async Task<IReadOnlyList<PostMural>> Mural()
    {
        await using var c = await dataSource.OpenConnectionAsync();
        return (await c.QueryAsync<PostMural>("""
            SELECT gi.id_usuario, u.nome AS nome_usuario, u.foto, gi.chave, gi.nivel, gi.concedida_em
              FROM ger_usuario_insignia gi
              JOIN ger_usuario u ON u.id = gi.id_usuario AND u.ativo
             WHERE gi.concedida_em >= now() - interval '30 days'
             ORDER BY gi.concedida_em DESC, gi.id DESC
             LIMIT 40
            """)).ToList();
    }

    public async Task<IReadOnlySet<string>> TelasLiberadas(long idUsuario)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        var urls = (await c.QueryAsync<string>("""
            SELECT DISTINCT lower(rtrim(m.url, '/')) FROM ger_usuario_modulo um JOIN ger_modulo m ON m.id = um.id_modulo
             WHERE um.id_usuario = @idUsuario AND m.url IS NOT NULL
            """, new { idUsuario })).ToHashSet();
        urls.Add("");
        if (urls.Contains("/solicitacoes")) urls.Add("/aprovacoes");
        return urls;
    }

    public async Task<IReadOnlyList<DateTime>> DiasCheckIn(long idUsuario)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        return [.. (await DiasCheckIn(c, idUsuario, DateTime.Now)).Order()];
    }

    public async Task<int> ApurarUsuario(long idUsuario)
    {
        var desligadas = await Desligadas();
        await using var c = await dataSource.OpenConnectionAsync();
        var novas = 0;
        foreach (var sql in Regras)
            novas += await Conceder(c, await c.QueryAsync<Apurado>($"SELECT * FROM ({sql}) r WHERE r.id_usuario = @idUsuario", new { idUsuario }), desligadas);
        return novas + await ConcederSerieCheckIn(c, idUsuario, DateTime.Now);
    }

    public async Task<IReadOnlyDictionary<string, decimal>> Progresso(long idUsuario)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        var p = await c.QueryFirstAsync<(decimal Favoritos, decimal Anos, decimal Kit, decimal Telas, decimal Buscas, decimal Limpas)>("""
            SELECT (SELECT count(*) FROM ger_usuario_favorito WHERE id_usuario = @idUsuario)::numeric,
                   coalesce((SELECT extract(year FROM age(current_date, data_admissao)) FROM ger_usuario WHERE id = @idUsuario), 0)::numeric,
                   ((SELECT foto IS NOT NULL FROM ger_usuario WHERE id = @idUsuario)::int
                    + (EXISTS (SELECT 1 FROM ger_usuario_favorito WHERE id_usuario = @idUsuario))::int
                    + (EXISTS (SELECT 1 FROM ger_usuario_preferencia WHERE id_usuario = @idUsuario AND chave = 'menu.v1'))::int
                    + (EXISTS (SELECT 1 FROM ger_usuario_preferencia WHERE id_usuario = @idUsuario AND chave = 'geral.inicial'))::int)::numeric,
                   (SELECT count(DISTINCT chave) FROM ger_usuario_evento WHERE id_usuario = @idUsuario AND tipo = 'TELA')::numeric,
                   (SELECT count(*) FROM ger_usuario_evento WHERE id_usuario = @idUsuario AND tipo = 'BUSCA')::numeric,
                   (SELECT count(*) FROM cmp_solicitacao s WHERE s.id_solicitante = @idUsuario
                       AND EXISTS (SELECT 1 FROM cmp_aprovacao a WHERE a.id_solicitacao = s.id AND a.situacao = 'A')
                       AND NOT EXISTS (SELECT 1 FROM cmp_aprovacao a WHERE a.id_solicitacao = s.id AND a.situacao = 'R'))::numeric
            """, new { idUsuario });
        var status = await StatusCheckIn(idUsuario, DateTime.Now);
        var r = new Dictionary<string, decimal>
        {
            ["cinco-estrelas-no-menu"] = p.Favoritos,
            ["kit-de-boas-vindas"] = p.Kit,
            ["explorador"] = p.Telas,
            ["atalho"] = p.Buscas,
            ["oc"] = p.Limpas,
        };
        foreach (var marco in new[] { 1, 2, 5, 10, 15, 20, 25 })
            r[$"{marco}-{(marco == 1 ? "ano" : "anos")}-de-casa"] = p.Anos;
        foreach (var (chave, _) in SequenciaCheckIn.Serie)
            r[chave] = status.Sequencia;
        return r;
    }

    private static async Task<int> Conceder(NpgsqlConnection c, IEnumerable<Apurado> apurados, IReadOnlySet<string> desligadas)
    {
        var novas = 0;
        foreach (var a in apurados)
        {
            if (desligadas.Contains(a.Chave) || !CatalogoInsignias.PorChave.TryGetValue(a.Chave, out var insignia) || insignia.Situacao != "apurada") continue;
            var nivel = NivelInsignia.Para(insignia.Niveis, a.Valor);
            if (insignia.Niveis is not null && nivel is null) continue;
            novas += await Inserir(c, a.IdUsuario, a.Chave, nivel, a.Periodo, a.Em);
        }
        return novas;
    }

    private static Task<int> Inserir(NpgsqlConnection c, long idUsuario, string chave, string? nivel, string? periodo, DateTime? em = null) =>
        c.ExecuteAsync("""
            INSERT INTO ger_usuario_insignia (id_usuario, chave, nivel, periodo, origem, concedida_em)
            VALUES (@idUsuario, @chave, @nivel, @periodo, 'A', coalesce(@em, now()))
            ON CONFLICT DO NOTHING
            """, new { idUsuario, chave, nivel, periodo, em });

    public async Task<IReadOnlySet<string>> Desligadas()
    {
        await using var c = await dataSource.OpenConnectionAsync();
        return (await c.QueryAsync<string>("SELECT chave FROM ger_insignia_desligada")).ToHashSet();
    }

    public async Task Ligar(string chave, bool ligada, long idAdministrador)
    {
        await using var c = await dataSource.OpenConnectionAsync();
        if (ligada)
            await c.ExecuteAsync("DELETE FROM ger_insignia_desligada WHERE chave = @chave", new { chave });
        else
            await c.ExecuteAsync("INSERT INTO ger_insignia_desligada (chave, desligada_por) VALUES (@chave, @idAdministrador) ON CONFLICT DO NOTHING", new { chave, idAdministrador });
    }

    public async Task<int> Apurar()
    {
        var desligadas = await Desligadas();
        await using var c = await dataSource.OpenConnectionAsync();
        var novas = 0;
        foreach (var sql in Regras)
            novas += await Conceder(c, await c.QueryAsync<Apurado>(sql, commandTimeout: 600), desligadas);
        foreach (var id in await c.QueryAsync<long>("SELECT DISTINCT id_usuario FROM ger_usuario_evento WHERE tipo = 'CHECKIN' AND dia >= current_date - 7"))
            novas += await ConcederSerieCheckIn(c, id, DateTime.Now);
        return novas;
    }
}
