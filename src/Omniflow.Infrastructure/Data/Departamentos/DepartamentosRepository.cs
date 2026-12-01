using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Departamentos;
using Omniflow.Application.Interfaces.Departamentos;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Departamentos;

public class DepartamentosRepository(NpgsqlDataSource dataSource) : IDepartamentosRepository
{
    private const string Entidade = "DEPARTAMENTO";

    private const string SqlSelect = """
        SELECT d.id, d.nome, d.sigla, d.centro_custo, d.id_responsavel, r.nome AS responsavel, d.orcamento_mensal,
               (SELECT count(*) FROM ger_usuario u WHERE u.id_departamento = d.id AND u.ativo)::int AS pessoas,
               d.ativo, d.data_criacao
          FROM ger_departamento d
          LEFT JOIN ger_usuario r ON r.id = d.id_responsavel
        """;

    public async Task<IEnumerable<DepartamentoDto>> ListarAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<DepartamentoDto>($"{SqlSelect} ORDER BY d.nome");
    }

    public async Task<DepartamentoDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<DepartamentoDto>($"{SqlSelect} WHERE d.id = @id", new { id });
    }

    public async Task<bool> ResponsavelAtivoAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM ger_usuario WHERE id = @idUsuario AND ativo)", new { idUsuario });
    }

    public async Task<bool> NomeEmUsoAsync(long? id, string nome)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM ger_departamento WHERE lower(nome) = lower(@nome) AND id IS DISTINCT FROM @id)",
            new { id, nome });
    }

    public async Task<long> CriarAsync(DepartamentoDadosInput dados, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var id = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO ger_departamento (nome, sigla, centro_custo, id_responsavel, orcamento_mensal)
            VALUES (@Nome, @Sigla, @CentroCusto, @IdResponsavel, @OrcamentoMensal)
            RETURNING id
            """, dados, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "CRIACAO", idUsuarioLogado, dados.Nome);
        await transacao.CommitAsync();
        return id;
    }

    public async Task<bool> EditarAsync(long id, DepartamentoDadosInput dados, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE ger_departamento
               SET nome = @Nome, sigla = @Sigla, centro_custo = @CentroCusto, id_responsavel = @IdResponsavel,
                   orcamento_mensal = @OrcamentoMensal
             WHERE id = @id
            """, new { id, dados.Nome, dados.Sigla, dados.CentroCusto, dados.IdResponsavel, dados.OrcamentoMensal }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "ALTERACAO", idUsuarioLogado, dados.Nome);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync(
            "UPDATE ger_departamento SET ativo = @ativo WHERE id = @id AND ativo <> @ativo", new { id, ativo }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, ativo ? "ATIVACAO" : "INATIVACAO", idUsuarioLogado);
        await transacao.CommitAsync();
        return true;
    }
}
