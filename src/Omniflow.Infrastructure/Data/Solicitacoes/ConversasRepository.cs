using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Solicitacoes;

namespace Omniflow.Infrastructure.Data.Solicitacoes;

public class ConversasRepository(NpgsqlDataSource dataSource) : IConversasRepository
{
    internal const string Envolvidos = """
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
            SELECT m.id, m.id_usuario, u.nome AS autor, m.texto, m.data_criacao, m.anexo_nome, m.anexo_tipo, m.anexo_tamanho
              FROM cmp_solicitacao_mensagem m
              JOIN ger_usuario u ON u.id = m.id_usuario
             WHERE m.id_solicitacao = @idSolicitacao AND m.id > @depois
             ORDER BY m.id
             LIMIT 500
            """, new { idSolicitacao, depois });
    }

    public async Task<IEnumerable<MencaoDto>> ListarMencoesAsync(long idSolicitacao, long depois)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<MencaoDto>("""
            SELECT c.id_mensagem, c.id_usuario
              FROM cmp_mensagem_mencao c
              JOIN cmp_solicitacao_mensagem m ON m.id = c.id_mensagem
             WHERE m.id_solicitacao = @idSolicitacao AND m.id > @depois
            """, new { idSolicitacao, depois });
    }

    public async Task<IEnumerable<ReacaoDto>> ListarReacoesAsync(long idSolicitacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ReacaoDto>("""
            SELECT r.id_mensagem, r.id_usuario, u.nome AS usuario, r.emoji
              FROM cmp_mensagem_reacao r
              JOIN cmp_solicitacao_mensagem m ON m.id = r.id_mensagem
              JOIN ger_usuario u ON u.id = r.id_usuario
             WHERE m.id_solicitacao = @idSolicitacao
             ORDER BY r.data_criacao
            """, new { idSolicitacao });
    }

    public async Task<bool> ReagirAsync(long idSolicitacao, long idMensagem, long idUsuario, string emoji)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        var existe = await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM cmp_solicitacao_mensagem WHERE id = @idMensagem AND id_solicitacao = @idSolicitacao)",
            new { idMensagem, idSolicitacao }, transacao);
        if (!existe) return false;
        var removidas = await conexao.ExecuteAsync(
            "DELETE FROM cmp_mensagem_reacao WHERE id_mensagem = @idMensagem AND id_usuario = @idUsuario AND emoji = @emoji",
            new { idMensagem, idUsuario, emoji }, transacao);
        if (removidas == 0)
            await conexao.ExecuteAsync("""
                INSERT INTO cmp_mensagem_reacao (id_mensagem, id_usuario, emoji)
                VALUES (@idMensagem, @idUsuario, @emoji)
                ON CONFLICT (id_mensagem, id_usuario) DO UPDATE SET emoji = EXCLUDED.emoji, data_criacao = now()
                """, new { idMensagem, idUsuario, emoji }, transacao);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<long> EnviarAsync(long idSolicitacao, long idUsuario, string texto, IReadOnlyCollection<long> mencionados, AnexoDto? anexo = null)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        var id = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO cmp_solicitacao_mensagem (id_solicitacao, id_usuario, texto, anexo_nome, anexo_tipo, anexo_tamanho, anexo)
            VALUES (@idSolicitacao, @idUsuario, @texto, @nome, @tipo, @tamanho, @conteudo)
            RETURNING id
            """, new { idSolicitacao, idUsuario, texto, nome = anexo?.Nome, tipo = anexo?.Tipo, tamanho = anexo?.Conteudo.Length, conteudo = anexo?.Conteudo }, transacao);
        if (mencionados.Count > 0)
            await conexao.ExecuteAsync($"""
                WITH {Envolvidos}
                INSERT INTO cmp_mensagem_mencao (id_mensagem, id_usuario)
                SELECT DISTINCT @id, e.id_usuario
                  FROM envolvidos e
                 WHERE e.id_solicitacao = @idSolicitacao AND e.id_usuario = ANY(@mencionados)
                """, new { id, idSolicitacao, mencionados = mencionados.ToArray() }, transacao);
        await MarcarAsync(conexao, transacao, idSolicitacao, idUsuario, id);
        await transacao.CommitAsync();
        return id;
    }

    public async Task<AnexoDto?> ObterAnexoAsync(long idSolicitacao, long idMensagem)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QuerySingleOrDefaultAsync<AnexoDto>("""
            SELECT anexo_nome AS nome, anexo_tipo AS tipo, anexo AS conteudo
              FROM cmp_solicitacao_mensagem
             WHERE id = @idMensagem AND id_solicitacao = @idSolicitacao AND anexo IS NOT NULL
            """, new { idMensagem, idSolicitacao });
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
