using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Dtos.Tarefas;
using Omniflow.Application.Interfaces.Tarefas;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Tarefas;

public class TarefasRepository(NpgsqlDataSource dataSource) : ITarefasRepository
{
    private const string Select = """
        SELECT t.id, t.titulo, t.descricao, t.tipo, t.prazo, t.id_responsavel, ur.nome AS responsavel,
               t.id_criador, uc.nome AS criador, t.id_solicitacao, s.numero AS numero_solicitacao, s.titulo AS titulo_solicitacao,
               t.concluida_em, t.criada_em
          FROM cmp_tarefa t
          JOIN ger_usuario ur ON ur.id = t.id_responsavel
          JOIN ger_usuario uc ON uc.id = t.id_criador
          LEFT JOIN cmp_solicitacao s ON s.id = t.id_solicitacao
        """;

    private const string Visivel = "(t.id_responsavel = @idUsuario OR t.id_criador = @idUsuario OR t.id_responsavel IN (SELECT id FROM subordinados))";

    public async Task<IEnumerable<TarefaDto>> ListarAsync(long idUsuario, bool equipe)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var filtro = equipe ? Visivel : "t.id_responsavel = @idUsuario";
        return await conexao.QueryAsync<TarefaDto>($"""
            {SqlSolicitacao.Subordinados}
            {Select}
             WHERE {filtro}
               AND (t.concluida_em IS NULL OR t.concluida_em > now() - interval '90 days')
             ORDER BY t.concluida_em IS NOT NULL, t.prazo NULLS LAST, t.id
            """, new { idUsuario });
    }

    public async Task<TarefaDto?> ObterVisivelAsync(long id, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<TarefaDto>($"""
            {SqlSolicitacao.Subordinados}
            {Select}
             WHERE t.id = @id AND {Visivel}
            """, new { id, idUsuario });
    }

    public async Task<IEnumerable<OpcaoDto>> EquipeAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>($"""
            {SqlSolicitacao.Subordinados}
            SELECT u.id, u.nome FROM ger_usuario u
             WHERE u.ativo AND u.id IN (SELECT id FROM subordinados)
             ORDER BY u.nome
            """, new { idUsuario });
    }

    public async Task<long> CriarAsync(TarefaDadosInput dados, long idResponsavel, long idCriador)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO cmp_tarefa (titulo, descricao, tipo, prazo, id_responsavel, id_criador, id_solicitacao)
            VALUES (@Titulo, @Descricao, @Tipo, @Prazo, @idResponsavel, @idCriador, @IdSolicitacao)
            RETURNING id
            """, new { dados.Titulo, dados.Descricao, dados.Tipo, dados.Prazo, idResponsavel, idCriador, dados.IdSolicitacao });
    }

    public async Task EditarAsync(long id, TarefaDadosInput dados, long idResponsavel)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("""
            UPDATE cmp_tarefa
               SET titulo = @Titulo, descricao = @Descricao, tipo = @Tipo, prazo = @Prazo,
                   id_responsavel = @idResponsavel, id_solicitacao = @IdSolicitacao
             WHERE id = @id
            """, new { id, dados.Titulo, dados.Descricao, dados.Tipo, dados.Prazo, idResponsavel, dados.IdSolicitacao });
    }

    public async Task ConcluirAsync(long id, bool concluida)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync(
            "UPDATE cmp_tarefa SET concluida_em = CASE WHEN @concluida THEN coalesce(concluida_em, now()) END WHERE id = @id",
            new { id, concluida });
    }

    public async Task ExcluirAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("DELETE FROM cmp_tarefa WHERE id = @id", new { id });
    }
}
