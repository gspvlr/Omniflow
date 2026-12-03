using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Insignias;
using Omniflow.Application.Interfaces.Insignias;

namespace Omniflow.Infrastructure.Data.Insignias;

public class InsigniasRepository(NpgsqlDataSource dataSource) : IInsigniasRepository
{
    private static readonly (string Chave, string Sql)[] Regras =
    [
        ("primeiro-pedido", "SELECT count(*) FROM cmp_solicitacao WHERE id_solicitante = @id AND data_envio IS NOT NULL"),
        ("quem-pede", "SELECT count(*) FROM cmp_solicitacao WHERE id_solicitante = @id AND data_envio IS NOT NULL"),
        ("planejador", "SELECT count(*) FROM cmp_solicitacao WHERE id_solicitante = @id AND data_envio IS NOT NULL AND data_necessidade - data_envio::date >= 7"),
        ("pedido-certeiro", """
            SELECT count(*) FROM cmp_solicitacao s
             WHERE s.id_solicitante = @id
               AND EXISTS (SELECT 1 FROM cmp_aprovacao a WHERE a.id_solicitacao = s.id AND a.situacao = 'A')
               AND NOT EXISTS (SELECT 1 FROM cmp_aprovacao a WHERE a.id_solicitacao = s.id AND a.situacao = 'R')
            """),
        ("chegou", "SELECT count(*) FROM cmp_ordem o JOIN cmp_solicitacao s ON s.id = o.id_solicitacao WHERE s.id_solicitante = @id AND o.situacao = 'R'"),
        ("decisor", "SELECT count(*) FROM cmp_aprovacao WHERE coalesce(id_decidido_por, id_aprovador) = @id AND situacao IN ('A', 'R')"),
        ("aprovador-agil", """
            SELECT count(*) FROM cmp_aprovacao
             WHERE coalesce(id_decidido_por, id_aprovador) = @id AND situacao IN ('A', 'R') AND data_decisao - data_envio <= interval '4 hours'
            """),
        ("reprovacao-que-ensina", "SELECT count(*) FROM cmp_aprovacao WHERE coalesce(id_decidido_por, id_aprovador) = @id AND situacao = 'R' AND length(btrim(coalesce(justificativa, ''))) >= 30"),
        ("tres-orcamentos", "SELECT count(*) FROM cmp_solicitacao s WHERE s.id_comprador = @id AND (SELECT count(*) FROM cmp_cotacao c WHERE c.id_solicitacao = s.id) >= 3"),
        ("comprador-de-volume", "SELECT count(*) FROM cmp_ordem WHERE id_comprador = @id AND situacao <> 'X'"),
        ("negociador", """
            SELECT coalesce(sum(greatest(m.media - o.valor_total, 0)), 0)
              FROM cmp_ordem o
              JOIN LATERAL (SELECT avg(c.valor_total) AS media, count(*) AS n FROM cmp_cotacao c WHERE c.id_solicitacao = o.id_solicitacao) m ON m.n > 1
             WHERE o.id_comprador = @id AND o.situacao <> 'X'
            """),
        ("bom-de-papo", "SELECT count(*) FROM cmp_solicitacao_mensagem WHERE id_usuario = @id"),
        ("cara-do-time", "SELECT count(*) FROM ger_usuario WHERE id = @id AND foto IS NOT NULL"),
        ("madrugador", "SELECT count(*) FROM cmp_solicitacao WHERE id_solicitante = @id AND data_envio IS NOT NULL AND extract(hour FROM data_envio AT TIME ZONE 'America/Sao_Paulo') < 7"),
        ("clube-do-milhao", "SELECT coalesce(sum(valor_total), 0) FROM cmp_ordem WHERE id_comprador = @id AND situacao <> 'X'"),
    ];

    private static readonly string ConsultaValores = string.Join("\nUNION ALL\n", Regras.Select(r => $"SELECT '{r.Chave}' AS chave, ({r.Sql})::numeric AS valor"));

    public async Task<IReadOnlyDictionary<string, decimal>> ApurarValoresAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var linhas = await conexao.QueryAsync<(string Chave, decimal Valor)>(ConsultaValores, new { id = idUsuario });
        return linhas.ToDictionary(l => l.Chave, l => l.Valor);
    }

    public async Task ConcederAsync(long idUsuario, IEnumerable<(string Chave, int Nivel)> concessoes)
    {
        var lista = concessoes.ToList();
        if (lista.Count == 0) return;
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("""
            INSERT INTO ger_usuario_insignia (id_usuario, chave, nivel)
            SELECT @id, c.chave, c.nivel FROM unnest(@chaves, @niveis) AS c(chave, nivel)
            ON CONFLICT (id_usuario, chave, nivel) DO NOTHING
            """, new { id = idUsuario, chaves = lista.Select(c => c.Chave).ToArray(), niveis = lista.Select(c => (short)c.Nivel).ToArray() });
    }

    public async Task<IEnumerable<ConcessaoDto>> ListarConcessoesAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ConcessaoDto>("""
            SELECT chave, nivel::int AS nivel, concedida_em, visto_em IS NULL AS nova
              FROM ger_usuario_insignia WHERE id_usuario = @id
            """, new { id = idUsuario });
    }

    public async Task MarcarVistasAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("UPDATE ger_usuario_insignia SET visto_em = now() WHERE id_usuario = @id AND visto_em IS NULL", new { id = idUsuario });
    }
}
