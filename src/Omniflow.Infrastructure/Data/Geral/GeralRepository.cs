using Dapper;
using Npgsql;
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
}
