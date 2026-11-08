using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Solicitacoes;

namespace Omniflow.Infrastructure.Data.Solicitacoes;

public class ConversasRepository(NpgsqlDataSource dataSource) : IConversasRepository
{
    private const string Envolvidos = """
        envolvidos AS (
            SELECT s.id AS id_solicitacao, s.id_solicitante AS id_usuario, 'Solicitante' AS papel, 1 AS ordem FROM cmp_solicitacao s
            UNION ALL SELECT s.id, s.id_comprador, 'Comprador', 2 FROM cmp_solicitacao s WHERE s.id_comprador IS NOT NULL
            UNION ALL SELECT a.id_solicitacao, a.id_aprovador, 'Aprovador', 3 FROM cmp_aprovacao a
            UNION ALL SELECT m.id_solicitacao, m.id_usuario, 'Participante', 4 FROM cmp_solicitacao_mensagem m
        )
        """;

    public async Task<IEnumerable<ParticipanteDto>> ListarParticipantesAsync(long idSolicitacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ParticipanteDto>($"""
            WITH {Envolvidos}
            SELECT id, nome, papel FROM (
                SELECT DISTINCT ON (u.id) u.id, u.nome, e.papel, e.ordem
                  FROM envolvidos e
                  JOIN ger_usuario u ON u.id = e.id_usuario
                 WHERE e.id_solicitacao = @idSolicitacao
                 ORDER BY u.id, e.ordem) p
             ORDER BY ordem, nome
            """, new { idSolicitacao });
    }

    public async Task<IEnumerable<MensagemDto>> ListarMensagensAsync(long idSolicitacao, long depois)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<MensagemDto>("""
            SELECT m.id, m.id_usuario, u.nome AS autor, m.texto, m.data_criacao
              FROM cmp_solicitacao_mensagem m
              JOIN ger_usuario u ON u.id = m.id_usuario
             WHERE m.id_solicitacao = @idSolicitacao AND m.id > @depois
             ORDER BY m.id
             LIMIT 500
            """, new { idSolicitacao, depois });
    }

    public async Task<long> EnviarAsync(long idSolicitacao, long idUsuario, string texto)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        var id = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO cmp_solicitacao_mensagem (id_solicitacao, id_usuario, texto)
            VALUES (@idSolicitacao, @idUsuario, @texto)
            RETURNING id
            """, new { idSolicitacao, idUsuario, texto }, transacao);
        await MarcarAsync(conexao, transacao, idSolicitacao, idUsuario, id);
        await transacao.CommitAsync();
        return id;
    }

    public async Task MarcarLidasAsync(long idSolicitacao, long idUsuario, long ateId)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await MarcarAsync(conexao, null, idSolicitacao, idUsuario, ateId);
    }

    public async Task<IEnumerable<NaoLidasDto>> ContarNaoLidasAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<NaoLidasDto>($"""
            WITH {Envolvidos}
            SELECT m.id_solicitacao, count(*)::int AS quantidade
              FROM cmp_solicitacao_mensagem m
              LEFT JOIN cmp_solicitacao_leitura l ON l.id_solicitacao = m.id_solicitacao AND l.id_usuario = @idUsuario
             WHERE m.id_usuario <> @idUsuario
               AND m.id > coalesce(l.id_ultima_mensagem, 0)
               AND EXISTS (SELECT 1 FROM envolvidos e WHERE e.id_solicitacao = m.id_solicitacao AND e.id_usuario = @idUsuario)
             GROUP BY m.id_solicitacao
            """, new { idUsuario });
    }

    private static Task MarcarAsync(NpgsqlConnection conexao, NpgsqlTransaction? transacao, long idSolicitacao, long idUsuario, long ateId) =>
        conexao.ExecuteAsync("""
            INSERT INTO cmp_solicitacao_leitura (id_solicitacao, id_usuario, id_ultima_mensagem)
            VALUES (@idSolicitacao, @idUsuario, @ateId)
            ON CONFLICT (id_solicitacao, id_usuario)
            DO UPDATE SET id_ultima_mensagem = GREATEST(cmp_solicitacao_leitura.id_ultima_mensagem, EXCLUDED.id_ultima_mensagem)
            """, new { idSolicitacao, idUsuario, ateId }, transacao);
}
