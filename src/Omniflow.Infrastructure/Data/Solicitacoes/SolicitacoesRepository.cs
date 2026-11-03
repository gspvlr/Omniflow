using System.Data;
using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Solicitacoes;

public class SolicitacoesRepository(NpgsqlDataSource dataSource) : ISolicitacoesRepository
{
    private const string Entidade = "SOLICITACAO";

    private const string SqlSelect = """
        SELECT s.id, s.numero, s.titulo, s.situacao, s.prioridade, s.data_necessidade, s.data_criacao, s.data_envio,
               s.id_filial, f.nome AS filial, s.id_departamento, d.nome AS departamento,
               s.id_solicitante, us.nome AS solicitante, s.id_comprador, uc.nome AS comprador,
               (SELECT count(*) FROM cmp_solicitacao_item i WHERE i.id_solicitacao = s.id)::int AS quantidade_itens,
               s.justificativa, s.centro_custo, s.motivo_cancelamento, s.id_cotacao_escolhida, s.motivo_escolha
          FROM cmp_solicitacao s
          JOIN ger_filial f ON f.id = s.id_filial
          JOIN ger_departamento d ON d.id = s.id_departamento
          JOIN ger_usuario us ON us.id = s.id_solicitante
          LEFT JOIN ger_usuario uc ON uc.id = s.id_comprador
        """;

    public async Task<SolicitacaoCriadaDto> CriarAsync(SolicitacaoDadosInput dados, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var criada = await conexao.QuerySingleAsync<SolicitacaoCriadaDto>("""
            INSERT INTO cmp_solicitacao (titulo, justificativa, id_solicitante, id_departamento, id_filial,
                                         centro_custo, prioridade, data_necessidade)
            VALUES (@Titulo, @Justificativa, @idUsuario, @IdDepartamento, @IdFilial,
                    @CentroCusto, @Prioridade, @DataNecessidade)
            RETURNING id, numero
            """, Parametros(dados, idUsuario), transacao);

        await InserirItensAsync(conexao, transacao, criada.Id, dados.Itens);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, criada.Id, "CRIACAO", idUsuario);
        await transacao.CommitAsync();
        return criada;
    }

    public async Task<bool> EditarAsync(long id, SolicitacaoDadosInput dados, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = Parametros(dados, idUsuario);
        parametros.Add("id", id);
        parametros.Add("rascunho", SituacaoSolicitacao.Rascunho.ToString());

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_solicitacao
               SET titulo = @Titulo, justificativa = @Justificativa, id_departamento = @IdDepartamento,
                   id_filial = @IdFilial, centro_custo = @CentroCusto, prioridade = @Prioridade,
                   data_necessidade = @DataNecessidade
             WHERE id = @id AND id_solicitante = @idUsuario AND situacao = @rascunho
            """, parametros, transacao);

        if (alteradas == 0)
            return false;

        await conexao.ExecuteAsync("DELETE FROM cmp_solicitacao_item WHERE id_solicitacao = @id", new { id }, transacao);
        await InserirItensAsync(conexao, transacao, id, dados.Itens);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "ALTERACAO", idUsuario);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<SolicitacaoDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var solicitacao = await conexao.QueryFirstOrDefaultAsync<SolicitacaoDto>($"{SqlSelect} WHERE s.id = @id", new { id });
        if (solicitacao is null)
            return null;

        solicitacao.Itens = (await conexao.QueryAsync<SolicitacaoItemDto>("""
            SELECT id, sequencia, descricao, especificacao, quantidade, unidade
              FROM cmp_solicitacao_item
             WHERE id_solicitacao = @id
             ORDER BY sequencia
            """, new { id })).ToList();

        return solicitacao;
    }

    public async Task<IEnumerable<SolicitacaoResumoDto>> ListarDoSolicitanteAsync(long idUsuario, char? situacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<SolicitacaoResumoDto>($"""
            {SqlSelect}
             WHERE s.id_solicitante = @idUsuario
               AND (CAST(@situacao AS text) IS NULL OR s.situacao = CAST(@situacao AS text))
             ORDER BY s.id DESC
             LIMIT 200
            """, new { idUsuario, situacao = situacao?.ToString() });
    }

    public async Task<bool> EhAprovadorAsync(long id, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>("""
            SELECT EXISTS (SELECT 1 FROM cmp_aprovacao
                            WHERE id_solicitacao = @id AND (id_aprovador = @idUsuario OR id_decidido_por = @idUsuario))
            """, new { id, idUsuario });
    }

    public async Task<bool> EnviarAsync(long id, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_solicitacao
               SET situacao = @aguardando, data_envio = now()
             WHERE id = @id AND situacao = @rascunho
            """, new
            {
                id,
                rascunho = SituacaoSolicitacao.Rascunho.ToString(),
                aguardando = SituacaoSolicitacao.AguardandoCotacao.ToString()
            }, transacao);

        if (alteradas == 0)
            return false;

        await conexao.ExecuteAsync("""
            INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
            SELECT DISTINCT um.id_usuario,
                   'Nova solicitação para cotar',
                   'SC-' || lpad(s.numero::text, 6, '0') || ' · ' || s.titulo,
                   '/cotacoes/' || s.id
              FROM cmp_solicitacao s
              JOIN ger_usuario_modulo um ON um.id_filial = s.id_filial AND um.id_modulo = @modulo
              JOIN ger_usuario u ON u.id = um.id_usuario AND u.ativo
             WHERE s.id = @id AND um.id_usuario <> @idUsuario
            """, new { id, idUsuario, modulo = Modulos.Cotacoes }, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "ENVIO", idUsuario);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> CancelarAsync(long id, char situacaoAtual, string motivo, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_solicitacao
               SET situacao = @cancelada, motivo_cancelamento = @motivo, data_conclusao = now()
             WHERE id = @id AND situacao = @situacaoAtual
            """, new
            {
                id,
                motivo,
                situacaoAtual = situacaoAtual.ToString(),
                cancelada = SituacaoSolicitacao.Cancelada.ToString()
            }, transacao);

        if (alteradas == 0)
            return false;

        await conexao.ExecuteAsync("""
            INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
            SELECT id_comprador, 'Solicitação cancelada',
                   'SC-' || lpad(numero::text, 6, '0') || ' · ' || @motivo, '/cotacoes/' || id
              FROM cmp_solicitacao
             WHERE id = @id AND id_comprador IS NOT NULL
            """, new { id, motivo }, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "CANCELAMENTO", idUsuario, motivo);
        await transacao.CommitAsync();
        return true;
    }

    private static DynamicParameters Parametros(SolicitacaoDadosInput dados, long idUsuario)
    {
        var parametros = new DynamicParameters(new
        {
            Titulo = dados.Titulo.Trim(),
            dados.Justificativa,
            dados.IdDepartamento,
            dados.IdFilial,
            dados.CentroCusto,
            dados.Prioridade,
            DataNecessidade = dados.DataNecessidade.Date
        });
        parametros.Add("idUsuario", idUsuario);
        return parametros;
    }

    private static Task InserirItensAsync(IDbConnection conexao, IDbTransaction transacao, long idSolicitacao, List<SolicitacaoItemInput> itens) =>
        conexao.ExecuteAsync("""
            INSERT INTO cmp_solicitacao_item (id_solicitacao, sequencia, descricao, especificacao, quantidade, unidade)
            VALUES (@idSolicitacao, @sequencia, @descricao, @especificacao, @quantidade, @unidade)
            """, itens.Select((item, indice) => new
            {
                idSolicitacao,
                sequencia = indice + 1,
                descricao = item.Descricao.Trim(),
                especificacao = item.Especificacao,
                quantidade = item.Quantidade,
                unidade = item.Unidade.Trim().ToUpperInvariant()
            }), transacao);
}
