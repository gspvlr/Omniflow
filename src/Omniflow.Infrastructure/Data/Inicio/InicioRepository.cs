using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Inicio;
using Omniflow.Application.Interfaces.Inicio;

namespace Omniflow.Infrastructure.Data.Inicio;

public class InicioRepository(NpgsqlDataSource dataSource) : IInicioRepository
{
    public async Task<IEnumerable<OrcamentoDepartamentoDto>> ListarOrcamentosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OrcamentoDepartamentoDto>(
            "SELECT id, orcamento_mensal FROM ger_departamento WHERE ativo AND orcamento_mensal IS NOT NULL");
    }

    public async Task<IEnumerable<FavoritoDto>> ListarFavoritosAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<FavoritoDto>("""
            SELECT m.id AS id_modulo, m.descricao, m.grupo, m.url
              FROM ger_usuario_favorito f
              JOIN ger_modulo m ON m.id = f.id_modulo AND m.ativo
             WHERE f.id_usuario = @idUsuario
               AND EXISTS (SELECT 1 FROM ger_usuario_modulo um
                            WHERE um.id_usuario = f.id_usuario AND um.id_modulo = f.id_modulo)
             ORDER BY f.data_criacao
            """, new { idUsuario });
    }

    public async Task<bool> RemoverFavoritoAsync(long idUsuario, long idModulo)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteAsync(
            "DELETE FROM ger_usuario_favorito WHERE id_usuario = @idUsuario AND id_modulo = @idModulo",
            new { idUsuario, idModulo }) > 0;
    }

    public async Task<bool> AdicionarFavoritoAsync(long idUsuario, long idModulo, int limite)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteAsync("""
            INSERT INTO ger_usuario_favorito (id_usuario, id_modulo)
            SELECT @idUsuario, @idModulo
             WHERE (SELECT count(*) FROM ger_usuario_favorito WHERE id_usuario = @idUsuario) < @limite
            ON CONFLICT DO NOTHING
            """, new { idUsuario, idModulo, limite }) > 0;
    }
}
