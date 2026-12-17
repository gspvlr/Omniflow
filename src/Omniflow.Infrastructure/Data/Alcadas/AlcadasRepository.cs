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
        SELECT a.id, a.id_usuario, u.nome AS usuario, u.login, u.cargo, a.id_departamento, d.nome AS departamento,
               a.id_filial, f.nome AS filial, a.valor_alcada AS valor, a.ativo, a.data_criacao, a.data_edicao
          FROM cmp_alcada a
          JOIN ger_usuario u ON u.id = a.id_usuario
          JOIN ger_departamento d ON d.id = a.id_departamento
          JOIN ger_filial f ON f.id = a.id_filial
        """;

    public async Task<IEnumerable<AlcadaDto>> ListarAsync(long[] filiais)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<AlcadaDto>(
            $"{SqlSelect} WHERE a.id_filial = ANY(@filiais) ORDER BY d.nome, f.nome, a.valor_alcada, u.nome",
            new { filiais });
    }

    public async Task<AlcadaDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<AlcadaDto>($"{SqlSelect} WHERE a.id = @id", new { id });
    }

    public async Task<AlcadaReferenciasDto> ConferirReferenciasAsync(long idUsuario, long[] departamentos, long[] filiais)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QuerySingleAsync<AlcadaReferenciasDto>("""
            SELECT EXISTS (SELECT 1 FROM ger_usuario WHERE id = @idUsuario AND ativo) AS usuario_ativo,
                   (SELECT bool_and(EXISTS (SELECT 1 FROM ger_departamento WHERE id = i AND ativo))
                      FROM unnest(@departamentos) i) AS departamento_ativo,
                   (SELECT bool_and(EXISTS (SELECT 1 FROM ger_filial WHERE id = i AND ativo))
                      FROM unnest(@filiais) i) AS filial_ativa
            """, new { idUsuario, departamentos, filiais });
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

    public async Task<AlcadaLoteDto> CriarEmLoteAsync(AlcadaLoteInput dados, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var existentes = (await conexao.QueryAsync<(long Id, long IdDepartamento, long IdFilial, decimal Valor, bool Ativo)>("""
            SELECT id, id_departamento, id_filial, valor_alcada, ativo
              FROM cmp_alcada
             WHERE id_usuario = @IdUsuario AND id_departamento = ANY(@Departamentos) AND id_filial = ANY(@Filiais)
               FOR UPDATE
            """, new { dados.IdUsuario, dados.Departamentos, dados.Filiais }, transacao))
            .ToDictionary(a => (a.IdDepartamento, a.IdFilial));

        int criadas = 0, atualizadas = 0, mantidas = 0;
        foreach (var idDepartamento in dados.Departamentos)
        foreach (var idFilial in dados.Filiais)
        {
            if (!existentes.TryGetValue((idDepartamento, idFilial), out var existente))
            {
                var id = await conexao.ExecuteScalarAsync<long>("""
                    INSERT INTO cmp_alcada (id_usuario, id_departamento, id_filial, valor_alcada, ativo, criado_por)
                    VALUES (@IdUsuario, @idDepartamento, @idFilial, @Valor, @Ativo, @idUsuarioLogado)
                    RETURNING id
                    """, new { dados.IdUsuario, idDepartamento, idFilial, dados.Valor, dados.Ativo, idUsuarioLogado }, transacao);
                await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "CRIACAO", idUsuarioLogado, $"Valor {dados.Valor:N2}", "LOTE");
                criadas++;
            }
            else if (dados.Substituir && (existente.Valor != dados.Valor || existente.Ativo != dados.Ativo))
            {
                await conexao.ExecuteAsync("""
                    UPDATE cmp_alcada SET valor_alcada = @Valor, ativo = @Ativo, alterado_por = @idUsuarioLogado, data_edicao = now()
                     WHERE id = @Id
                    """, new { existente.Id, dados.Valor, dados.Ativo, idUsuarioLogado }, transacao);
                if (existente.Valor != dados.Valor)
                    await Auditoria.RegistrarAsync(conexao, transacao, Entidade, existente.Id, "ALTERACAO", idUsuarioLogado,
                        $"Valor {existente.Valor:N2} para {dados.Valor:N2}", "LOTE");
                if (existente.Ativo != dados.Ativo)
                    await Auditoria.RegistrarAsync(conexao, transacao, Entidade, existente.Id, dados.Ativo ? "ATIVACAO" : "INATIVACAO",
                        idUsuarioLogado, null, "LOTE");
                atualizadas++;
            }
            else
                mantidas++;
        }

        await transacao.CommitAsync();
        return new AlcadaLoteDto(criadas, atualizadas, mantidas);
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

    public async Task ExcluirAsync(long id, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        await conexao.ExecuteAsync("DELETE FROM cmp_alcada WHERE id = @id", new { id }, transacao);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "EXCLUSAO", idUsuarioLogado);
        await transacao.CommitAsync();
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
