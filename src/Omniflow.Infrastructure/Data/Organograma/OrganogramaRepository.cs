using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Organograma;
using Omniflow.Application.Interfaces.Organograma;

namespace Omniflow.Infrastructure.Data.Organograma;

public class OrganogramaRepository(NpgsqlDataSource dataSource) : IOrganogramaRepository
{
    public async Task<IEnumerable<ColaboradorDto>> ListarColaboradoresAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ColaboradorDto>("""
            SELECT u.id, CASE WHEN g.ativo THEN u.id_gestor END AS id_chefe, u.nome, u.cargo, u.e_gestor,
                   f.nome AS filial, d.nome AS departamento, u.email, u.data_admissao, u.foto
              FROM ger_usuario u
              LEFT JOIN ger_usuario g ON g.id = u.id_gestor
              LEFT JOIN ger_filial f ON f.id = u.id_filial
              LEFT JOIN ger_departamento d ON d.id = u.id_departamento
             WHERE u.ativo
             ORDER BY u.nome
            """);
    }

    public async Task<IEnumerable<AlcadaColaboradorDto>> ListarAlcadasAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<AlcadaColaboradorDto>("""
            SELECT a.id_usuario, d.nome AS departamento, f.nome AS filial, a.valor_alcada AS valor
              FROM cmp_alcada a
              JOIN ger_departamento d ON d.id = a.id_departamento
              JOIN ger_filial f ON f.id = a.id_filial
             WHERE a.ativo
             ORDER BY a.id_usuario, a.valor_alcada DESC, d.nome
            """);
    }
}
