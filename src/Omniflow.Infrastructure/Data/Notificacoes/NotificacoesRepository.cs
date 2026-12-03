using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Notificacoes;
using Omniflow.Application.Interfaces.Notificacoes;

namespace Omniflow.Infrastructure.Data.Notificacoes;

public class NotificacoesRepository(NpgsqlDataSource dataSource) : INotificacoesRepository
{
    public async Task<IEnumerable<NotificacaoDto>> ListarAsync(long idUsuario, int limite)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<NotificacaoDto>("""
            SELECT id, titulo, mensagem, link, lida, data_criacao
              FROM ger_notificacao
             WHERE id_usuario = @idUsuario
             ORDER BY lida, id DESC
             LIMIT @limite
            """, new { idUsuario, limite });
    }

    public async Task MarcarLidaAsync(long idUsuario, long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("UPDATE ger_notificacao SET lida = TRUE WHERE id = @id AND id_usuario = @idUsuario", new { id, idUsuario });
    }

    public async Task MarcarTodasLidasAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("UPDATE ger_notificacao SET lida = TRUE WHERE id_usuario = @idUsuario AND NOT lida", new { idUsuario });
    }
}
