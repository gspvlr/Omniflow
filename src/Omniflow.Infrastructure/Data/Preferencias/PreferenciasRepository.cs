using Dapper;
using Npgsql;
using Omniflow.Application.Interfaces.Preferencias;

namespace Omniflow.Infrastructure.Data.Preferencias;

public class PreferenciasRepository(NpgsqlDataSource dataSource) : IPreferenciasRepository
{
    public async Task<string?> ObterAsync(long idUsuario, string chave)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<string?>(
            "SELECT valor FROM ger_usuario_preferencia WHERE id_usuario = @idUsuario AND chave = @chave", new { idUsuario, chave });
    }

    public async Task SalvarAsync(long idUsuario, string chave, string valor)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("""
            INSERT INTO ger_usuario_preferencia (id_usuario, chave, valor)
            VALUES (@idUsuario, @chave, @valor)
            ON CONFLICT (id_usuario, chave) DO UPDATE SET valor = EXCLUDED.valor, data_alteracao = now()
            """, new { idUsuario, chave, valor });
    }

    public async Task RemoverAsync(long idUsuario, string chave)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync(
            "DELETE FROM ger_usuario_preferencia WHERE id_usuario = @idUsuario AND chave = @chave", new { idUsuario, chave });
    }
}
