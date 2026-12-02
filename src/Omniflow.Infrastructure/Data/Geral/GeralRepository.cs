using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Domain;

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

    public async Task<bool> PossuiFuncaoAsync(long idUsuario, long idFuncao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM ger_usuario_funcao WHERE id_usuario = @idUsuario AND id_funcao = @idFuncao)",
            new { idUsuario, idFuncao });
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

    public async Task<IEnumerable<DepartamentoOpcaoDto>> ListarDepartamentosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<DepartamentoOpcaoDto>("SELECT id, nome, centro_custo FROM ger_departamento WHERE ativo ORDER BY nome");
    }

    public async Task<IEnumerable<OpcaoDto>> ListarCategoriasAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>("SELECT id, nome FROM cmp_categoria WHERE ativo ORDER BY ordem, nome");
    }

    public async Task<IEnumerable<UsuarioOpcaoDto>> ListarUsuariosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<UsuarioOpcaoDto>("SELECT id, nome, login, cargo FROM ger_usuario WHERE ativo ORDER BY nome");
    }

    public async Task<IEnumerable<Application.Dtos.Cotacoes.CompradorDto>> ListarCompradoresAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var linhas = await conexao.QueryAsync<(long Id, string Nome, long IdFilial)>($"""
            SELECT u.id, u.nome, um.id_filial
              FROM ger_usuario_modulo um
              JOIN ger_usuario u ON u.id = um.id_usuario AND u.ativo
             WHERE um.id_modulo = {Modulos.Cotacoes}
               AND um.id_filial IN (SELECT id_filial FROM ger_usuario_modulo WHERE id_usuario = @idUsuario AND id_modulo = {Modulos.Cotacoes})
             ORDER BY u.nome
            """, new { idUsuario });
        return linhas.GroupBy(l => (l.Id, l.Nome)).Select(g => new Application.Dtos.Cotacoes.CompradorDto(g.Key.Id, g.Key.Nome, g.Select(l => l.IdFilial).ToArray()));
    }

    public async Task<IEnumerable<long>> IdsFiliaisDoModuloAsync(long idUsuario, long idModulo)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<long>(
            "SELECT id_filial FROM ger_usuario_modulo WHERE id_usuario = @idUsuario AND id_modulo = @idModulo",
            new { idUsuario, idModulo });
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

    public async Task<IEnumerable<FornecedorOpcaoDto>> BuscarFornecedoresAsync(string? busca)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<FornecedorOpcaoDto>("""
            SELECT id, coalesce(nome_fantasia, razao_social) AS nome, documento
              FROM cmp_fornecedor
             WHERE ativo
               AND (@busca IS NULL
                    OR razao_social ILIKE '%' || @busca || '%'
                    OR nome_fantasia ILIKE '%' || @busca || '%'
                    OR (regexp_replace(@busca, '\D', '', 'g') <> '' AND documento LIKE regexp_replace(@busca, '\D', '', 'g') || '%'))
             ORDER BY 2
             LIMIT 30
            """, new { busca = string.IsNullOrWhiteSpace(busca) ? null : busca.Trim() });
    }

    public async Task<FichaUsuarioDto?> FichaUsuarioAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QuerySingleOrDefaultAsync<FichaUsuarioDto>("""
            SELECT u.id, u.nome, u.cargo, u.ativo, CASE WHEN u.ativo THEN u.email ELSE '' END AS email, CASE WHEN u.ativo THEN u.telefone END AS telefone, u.foto,
                   u.id_departamento, d.nome AS departamento, u.id_filial, f.nome AS filial, u.id_gestor, g.nome AS gestor
              FROM ger_usuario u
              LEFT JOIN ger_departamento d ON d.id = u.id_departamento
              LEFT JOIN ger_filial f ON f.id = u.id_filial
              LEFT JOIN ger_usuario g ON g.id = u.id_gestor
             WHERE u.id = @id
            """, new { id });
    }

    public async Task<FichaDepartamentoDto?> FichaDepartamentoAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var ficha = await conexao.QuerySingleOrDefaultAsync<FichaDepartamentoDto>("""
            SELECT d.id, d.nome, d.sigla, d.centro_custo, d.id_responsavel, r.nome AS responsavel
              FROM ger_departamento d
              LEFT JOIN ger_usuario r ON r.id = d.id_responsavel
             WHERE d.id = @id
            """, new { id });
        if (ficha is null) return null;
        ficha.Equipe = await conexao.QueryAsync<UsuarioOpcaoDto>(
            "SELECT id, nome, login, cargo FROM ger_usuario WHERE id_departamento = @id AND ativo ORDER BY nome", new { id });
        return ficha;
    }

    public async Task<FichaFilialDto?> FichaFilialAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QuerySingleOrDefaultAsync<FichaFilialDto>("""
            SELECT id, nome, razao_social, cnpj, telefone, logradouro, numero, bairro, cidade, uf, instrucoes_entrega
              FROM ger_filial
             WHERE id = @id
            """, new { id });
    }
}
