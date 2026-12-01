using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Chat;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Chat;
using Omniflow.Infrastructure.Data.Solicitacoes;

namespace Omniflow.Infrastructure.Data.Chat;

public class ChatRepository(NpgsqlDataSource dataSource) : IChatRepository
{
    public async Task<IEnumerable<ChatResumoDto>> ListarAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ChatResumoDto>($"""
            WITH {ConversasRepository.Envolvidos},
            meus AS (
                SELECT c.* FROM ger_chat c
                  JOIN ger_chat_participante p ON p.id_chat = c.id AND p.id_usuario = @idUsuario
            )
            SELECT c.tipo, c.id,
                   CASE WHEN c.tipo = 'G' THEN c.nome ELSE (
                       SELECT u.nome FROM ger_chat_participante p JOIN ger_usuario u ON u.id = p.id_usuario
                        WHERE p.id_chat = c.id AND p.id_usuario <> @idUsuario LIMIT 1) END AS titulo,
                   m.id_usuario AS id_autor_ultima, au.nome AS autor_ultima,
                   coalesce(nullif(m.texto, ''), m.anexo_nome) AS ultima_mensagem,
                   coalesce(m.data_criacao, c.data_criacao) AS data,
                   (SELECT count(*)::int FROM ger_chat_mensagem x
                      LEFT JOIN ger_chat_leitura l ON l.id_chat = x.id_chat AND l.id_usuario = @idUsuario
                     WHERE x.id_chat = c.id AND x.id_usuario <> @idUsuario AND x.id > coalesce(l.id_ultima_mensagem, 0)) AS nao_lidas
              FROM meus c
              LEFT JOIN LATERAL (SELECT * FROM ger_chat_mensagem WHERE id_chat = c.id ORDER BY id DESC LIMIT 1) m ON true
              LEFT JOIN ger_usuario au ON au.id = m.id_usuario
            UNION ALL
            SELECT 'S', s.id, 'SC-' || lpad(s.numero::text, 6, '0') || ' · ' || s.titulo,
                   m.id_usuario, au.nome, coalesce(nullif(m.texto, ''), m.anexo_nome), m.data_criacao,
                   (SELECT count(*)::int FROM cmp_solicitacao_mensagem x
                      LEFT JOIN cmp_solicitacao_leitura l ON l.id_solicitacao = x.id_solicitacao AND l.id_usuario = @idUsuario
                     WHERE x.id_solicitacao = s.id AND x.id_usuario <> @idUsuario AND x.id > coalesce(l.id_ultima_mensagem, 0))
              FROM cmp_solicitacao s
              JOIN LATERAL (SELECT * FROM cmp_solicitacao_mensagem WHERE id_solicitacao = s.id ORDER BY id DESC LIMIT 1) m ON true
              JOIN ger_usuario au ON au.id = m.id_usuario
             WHERE EXISTS (SELECT 1 FROM envolvidos e WHERE e.id_solicitacao = s.id AND e.id_usuario = @idUsuario)
             ORDER BY data DESC
            """, new { idUsuario });
    }

    public async Task<bool> EhParticipanteAsync(long idChat, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM ger_chat_participante WHERE id_chat = @idChat AND id_usuario = @idUsuario)", new { idChat, idUsuario });
    }

    public async Task<long?> ObterDiretaAsync(long idUsuario, long idOutro)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<long?>("""
            SELECT c.id FROM ger_chat c
             WHERE c.tipo = 'D'
               AND EXISTS (SELECT 1 FROM ger_chat_participante p WHERE p.id_chat = c.id AND p.id_usuario = @idUsuario)
               AND EXISTS (SELECT 1 FROM ger_chat_participante p WHERE p.id_chat = c.id AND p.id_usuario = @idOutro)
             LIMIT 1
            """, new { idUsuario, idOutro });
    }

    public async Task<int> ContarUsuariosAtivosAsync(IReadOnlyCollection<long> ids)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<int>("SELECT count(*)::int FROM ger_usuario WHERE ativo AND id = ANY(@ids)", new { ids = ids.ToArray() });
    }

    public async Task<long> CriarAsync(char tipo, string? nome, long idCriador, IReadOnlyCollection<long> participantes)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        var id = await conexao.ExecuteScalarAsync<long>(
            "INSERT INTO ger_chat (tipo, nome, id_criador) VALUES (@tipo, @nome, @idCriador) RETURNING id",
            new { tipo = tipo.ToString(), nome, idCriador }, transacao);
        await conexao.ExecuteAsync(
            "INSERT INTO ger_chat_participante (id_chat, id_usuario) SELECT @id, unnest(@participantes) ON CONFLICT DO NOTHING",
            new { id, participantes = participantes.ToArray() }, transacao);
        await transacao.CommitAsync();
        return id;
    }

    public async Task<IEnumerable<ParticipanteDto>> ListarParticipantesAsync(long idChat)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ParticipanteDto>("""
            SELECT u.id, u.nome, CASE WHEN u.id = c.id_criador AND c.tipo = 'G' THEN 'Criou o grupo' ELSE coalesce(u.cargo, 'Participante') END AS papel
              FROM ger_chat_participante p
              JOIN ger_chat c ON c.id = p.id_chat
              JOIN ger_usuario u ON u.id = p.id_usuario
             WHERE p.id_chat = @idChat
             ORDER BY (u.id = c.id_criador) DESC, u.nome
            """, new { idChat });
    }

    public async Task<IEnumerable<MensagemDto>> ListarMensagensAsync(long idChat, long depois)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<MensagemDto>("""
            SELECT m.id, m.id_usuario, u.nome AS autor, m.texto, m.data_criacao, m.anexo_nome, m.anexo_tipo, m.anexo_tamanho
              FROM ger_chat_mensagem m
              JOIN ger_usuario u ON u.id = m.id_usuario
             WHERE m.id_chat = @idChat AND m.id > @depois
             ORDER BY m.id
             LIMIT 500
            """, new { idChat, depois });
    }

    public async Task<IEnumerable<MencaoDto>> ListarMencoesAsync(long idChat, long depois)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<MencaoDto>("""
            SELECT c.id_mensagem, c.id_usuario
              FROM ger_chat_mencao c
              JOIN ger_chat_mensagem m ON m.id = c.id_mensagem
             WHERE m.id_chat = @idChat AND m.id > @depois
            """, new { idChat, depois });
    }

    public async Task<IEnumerable<ReacaoDto>> ListarReacoesAsync(long idChat)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ReacaoDto>("""
            SELECT r.id_mensagem, r.id_usuario, u.nome AS usuario, r.emoji
              FROM ger_chat_reacao r
              JOIN ger_chat_mensagem m ON m.id = r.id_mensagem
              JOIN ger_usuario u ON u.id = r.id_usuario
             WHERE m.id_chat = @idChat
             ORDER BY r.data_criacao
            """, new { idChat });
    }

    public async Task<bool> ReagirAsync(long idChat, long idMensagem, long idUsuario, string emoji)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        var existe = await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM ger_chat_mensagem WHERE id = @idMensagem AND id_chat = @idChat)",
            new { idMensagem, idChat }, transacao);
        if (!existe) return false;
        var removidas = await conexao.ExecuteAsync(
            "DELETE FROM ger_chat_reacao WHERE id_mensagem = @idMensagem AND id_usuario = @idUsuario AND emoji = @emoji",
            new { idMensagem, idUsuario, emoji }, transacao);
        if (removidas == 0)
            await conexao.ExecuteAsync("""
                INSERT INTO ger_chat_reacao (id_mensagem, id_usuario, emoji)
                VALUES (@idMensagem, @idUsuario, @emoji)
                ON CONFLICT (id_mensagem, id_usuario) DO UPDATE SET emoji = EXCLUDED.emoji, data_criacao = now()
                """, new { idMensagem, idUsuario, emoji }, transacao);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<long> EnviarAsync(long idChat, long idUsuario, string texto, IReadOnlyCollection<long> mencionados, AnexoDto? anexo)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        var id = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO ger_chat_mensagem (id_chat, id_usuario, texto, anexo_nome, anexo_tipo, anexo_tamanho, anexo)
            VALUES (@idChat, @idUsuario, @texto, @nome, @tipo, @tamanho, @conteudo)
            RETURNING id
            """, new { idChat, idUsuario, texto, nome = anexo?.Nome, tipo = anexo?.Tipo, tamanho = anexo?.Conteudo.Length, conteudo = anexo?.Conteudo }, transacao);
        if (mencionados.Count > 0)
            await conexao.ExecuteAsync("""
                INSERT INTO ger_chat_mencao (id_mensagem, id_usuario)
                SELECT @id, p.id_usuario FROM ger_chat_participante p
                 WHERE p.id_chat = @idChat AND p.id_usuario = ANY(@mencionados)
                """, new { id, idChat, mencionados = mencionados.ToArray() }, transacao);
        await MarcarAsync(conexao, transacao, idChat, idUsuario, id);
        await transacao.CommitAsync();
        return id;
    }

    public async Task<AnexoDto?> ObterAnexoAsync(long idChat, long idMensagem)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QuerySingleOrDefaultAsync<AnexoDto>("""
            SELECT anexo_nome AS nome, anexo_tipo AS tipo, anexo AS conteudo
              FROM ger_chat_mensagem
             WHERE id = @idMensagem AND id_chat = @idChat AND anexo IS NOT NULL
            """, new { idMensagem, idChat });
    }

    public async Task MarcarLidasAsync(long idChat, long idUsuario, long ateId)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await MarcarAsync(conexao, null, idChat, idUsuario, ateId);
    }

    private static Task MarcarAsync(NpgsqlConnection conexao, NpgsqlTransaction? transacao, long idChat, long idUsuario, long ateId) =>
        conexao.ExecuteAsync("""
            INSERT INTO ger_chat_leitura (id_chat, id_usuario, id_ultima_mensagem)
            VALUES (@idChat, @idUsuario, @ateId)
            ON CONFLICT (id_chat, id_usuario)
            DO UPDATE SET id_ultima_mensagem = GREATEST(ger_chat_leitura.id_ultima_mensagem, EXCLUDED.id_ultima_mensagem)
            """, new { idChat, idUsuario, ateId }, transacao);
}
