using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Interfaces.Geral;

namespace Omniflow.Infrastructure.Data.Geral;

public class GeralRepository(NpgsqlDataSource dataSource) : IGeralRepository
{
    public async Task<int> ContarTabelasAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<int>(
            "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'omniflow'");
    }

    public async Task<bool> PossuiModuloAsync(long idUsuario, long idFilial, long idModulo)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>("""
            SELECT EXISTS (
                SELECT 1
                  FROM ger_usuario_modulo um
                  JOIN ger_usuario u ON u.id = um.id_usuario AND u.ativo
                  JOIN ger_filial f ON f.id = um.id_filial AND f.ativo
                 WHERE um.id_usuario = @idUsuario AND um.id_filial = @idFilial AND um.id_modulo = @idModulo)
            """, new { idUsuario, idFilial, idModulo });
    }

    public async Task<bool> PossuiModuloEmAlgumaFilialAsync(long idUsuario, long idModulo)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>("""
            SELECT EXISTS (
                SELECT 1
                  FROM ger_usuario_modulo um
                  JOIN ger_usuario u ON u.id = um.id_usuario AND u.ativo
                 WHERE um.id_usuario = @idUsuario AND um.id_modulo = @idModulo)
            """, new { idUsuario, idModulo });
    }

    public async Task<IEnumerable<OpcaoDto>> ListarDepartamentosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>("SELECT id, nome FROM ger_departamento WHERE ativo ORDER BY nome");
    }

    public async Task<IEnumerable<UsuarioOpcaoDto>> ListarUsuariosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<UsuarioOpcaoDto>("SELECT id, nome, login, cargo FROM ger_usuario WHERE ativo ORDER BY nome");
    }

    public async Task<IEnumerable<OpcaoDto>> ListarFiliaisDoModuloAsync(long idUsuario, long idModulo)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>("""
            SELECT f.id, f.nome
              FROM ger_usuario_modulo um
              JOIN ger_filial f ON f.id = um.id_filial AND f.ativo
             WHERE um.id_usuario = @idUsuario AND um.id_modulo = @idModulo
             ORDER BY f.nome
            """, new { idUsuario, idModulo });
    }

    public async Task<IEnumerable<OpcaoDto>> BuscarFornecedoresAsync(string? busca)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>("""
            SELECT id, coalesce(nome_fantasia, razao_social) AS nome
              FROM cmp_fornecedor
             WHERE ativo
               AND (@busca IS NULL
                    OR razao_social ILIKE '%' || @busca || '%'
                    OR nome_fantasia ILIKE '%' || @busca || '%'
                    OR documento LIKE regexp_replace(@busca, '\D', '', 'g') || '%')
             ORDER BY 2
             LIMIT 30
            """, new { busca = string.IsNullOrWhiteSpace(busca) ? null : busca.Trim() });
    }
}
