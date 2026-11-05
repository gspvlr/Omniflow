using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Alcadas;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Interfaces.Alcadas;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Alcadas;

public class AlcadasRepository(NpgsqlDataSource dataSource) : IAlcadasRepository
{
    private const string Entidade = "ALCADA";

    private const string SqlSelect = """
        SELECT a.id, a.id_usuario, u.nome AS usuario, a.id_departamento, d.nome AS departamento,
               a.id_filial, f.nome AS filial, a.valor_alcada AS valor, a.ativo, a.data_criacao, a.data_edicao
          FROM cmp_alcada a
          JOIN ger_usuario u ON u.id = a.id_usuario
          JOIN ger_departamento d ON d.id = a.id_departamento
          JOIN ger_filial f ON f.id = a.id_filial
        """;

    public async Task<IEnumerable<AlcadaDto>> ListarAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<AlcadaDto>($"{SqlSelect} ORDER BY d.nome, f.nome, a.valor_alcada, u.nome");
    }

    public async Task<AlcadaDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<AlcadaDto>($"{SqlSelect} WHERE a.id = @id", new { id });
    }

    public async Task<AlcadaReferenciasDto> ConferirReferenciasAsync(long idUsuario, long idDepartamento, long idFilial)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QuerySingleAsync<AlcadaReferenciasDto>("""
            SELECT EXISTS (SELECT 1 FROM ger_usuario WHERE id = @idUsuario AND ativo) AS usuario_ativo,
                   EXISTS (SELECT 1 FROM ger_departamento WHERE id = @idDepartamento AND ativo) AS departamento_ativo,
                   EXISTS (SELECT 1 FROM ger_filial WHERE id = @idFilial AND ativo) AS filial_ativa
            """, new { idUsuario, idDepartamento, idFilial });
    }

    public async Task<bool?> SituacaoDoTrioAsync(long idUsuario, long idDepartamento, long idFilial)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool?>(
            "SELECT ativo FROM cmp_alcada WHERE id_usuario = @idUsuario AND id_departamento = @idDepartamento AND id_filial = @idFilial",
            new { idUsuario, idDepartamento, idFilial });
    }

    public async Task<long> CriarAsync(AlcadaDadosInput dados, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var id = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO cmp_alcada (id_usuario, id_departamento, id_filial, valor_alcada, criado_por)
            VALUES (@IdUsuario, @IdDepartamento, @IdFilial, @Valor, @idUsuarioLogado)
            RETURNING id
            """, new { dados.IdUsuario, dados.IdDepartamento, dados.IdFilial, dados.Valor, idUsuarioLogado }, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "CRIACAO", idUsuarioLogado, $"Valor {dados.Valor:N2}");
        await transacao.CommitAsync();
        return id;
    }

    public async Task<bool> EditarValorAsync(long id, decimal valor, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var anterior = await conexao.ExecuteScalarAsync<decimal?>(
            "SELECT valor_alcada FROM cmp_alcada WHERE id = @id FOR UPDATE", new { id }, transacao);

        if (anterior is null)
            return false;

        await conexao.ExecuteAsync("""
            UPDATE cmp_alcada SET valor_alcada = @valor, alterado_por = @idUsuarioLogado, data_edicao = now()
             WHERE id = @id
            """, new { id, valor, idUsuarioLogado }, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "ALTERACAO", idUsuarioLogado, $"Valor {anterior:N2} para {valor:N2}");
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_alcada SET ativo = @ativo, alterado_por = @idUsuarioLogado, data_edicao = now()
             WHERE id = @id AND ativo <> @ativo
            """, new { id, ativo, idUsuarioLogado }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, ativo ? "ATIVACAO" : "INATIVACAO", idUsuarioLogado);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<IEnumerable<OpcaoDto>> ListarUsuariosAtivosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>("SELECT id, nome FROM ger_usuario WHERE ativo ORDER BY nome");
    }

    public async Task<IEnumerable<OpcaoDto>> ListarFiliaisAtivasAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>("SELECT id, nome FROM ger_filial WHERE ativo ORDER BY nome");
    }
}
