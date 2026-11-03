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

    private const string MensagemNotificacao = "'SC-' || lpad(s.numero::text, 6, '0') || ' · ' || s.titulo";

    private const string NotificarSolicitante = $"""
        INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
        SELECT s.id_solicitante, @titulo, {MensagemNotificacao}, '/solicitacoes/' || s.id
          FROM cmp_solicitacao s
         WHERE s.id = @id
        """;

    private const string NotificarComprador = $"""
        INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
        SELECT s.id_comprador, @titulo, {MensagemNotificacao}, '/cotacoes/' || s.id
          FROM cmp_solicitacao s
         WHERE s.id = @id AND s.id_comprador IS NOT NULL AND s.id_comprador <> @idUsuario
        """;

    private static readonly string NotificarCompradoresDaFilial = $"""
        INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
        SELECT DISTINCT um.id_usuario, @titulo, {MensagemNotificacao}, '/cotacoes/' || s.id
          FROM cmp_solicitacao s
          JOIN ger_usuario_modulo um ON um.id_filial = s.id_filial AND um.id_modulo = {Modulos.Cotacoes}
          JOIN ger_usuario u ON u.id = um.id_usuario AND u.ativo
         WHERE s.id = @id AND um.id_usuario <> @idUsuario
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

    public async Task<IEnumerable<SolicitacaoResumoDto>> ListarFilaCotacaoAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<SolicitacaoResumoDto>($"""
            {SqlSelect}
             WHERE (s.situacao = @aguardando
                    AND EXISTS (SELECT 1 FROM ger_usuario_modulo um
                                 WHERE um.id_usuario = @idUsuario AND um.id_filial = s.id_filial AND um.id_modulo = {Modulos.Cotacoes}))
                OR (s.situacao = @emCotacao AND s.id_comprador = @idUsuario)
             ORDER BY CASE s.prioridade WHEN 'URGENTE' THEN 0 WHEN 'ALTA' THEN 1 WHEN 'NORMAL' THEN 2 ELSE 3 END,
                      s.data_necessidade, s.id
            """, new
            {
                idUsuario,
                aguardando = SituacaoSolicitacao.AguardandoCotacao.ToString(),
                emCotacao = SituacaoSolicitacao.EmCotacao.ToString()
            });
    }

    public async Task<bool> EhAprovadorAsync(long id, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>("""
            SELECT EXISTS (SELECT 1 FROM cmp_aprovacao
                            WHERE id_solicitacao = @id AND (id_aprovador = @idUsuario OR id_decidido_por = @idUsuario))
            """, new { id, idUsuario });
    }

    public Task<bool> EnviarAsync(long id, long idUsuario) =>
        TransicionarAsync(id, SituacaoSolicitacao.Rascunho, SituacaoSolicitacao.AguardandoCotacao, idUsuario, "ENVIO",
            campos: ", data_envio = now()",
            notificacao: NotificarCompradoresDaFilial, tituloNotificacao: "Nova solicitação para cotar");

    public Task<bool> CancelarAsync(long id, char situacaoAtual, string motivo, long idUsuario) =>
        TransicionarAsync(id, situacaoAtual, SituacaoSolicitacao.Cancelada, idUsuario, "CANCELAMENTO", motivo,
            campos: ", motivo_cancelamento = @detalhes, data_conclusao = now()",
            notificacao: NotificarComprador, tituloNotificacao: "Solicitação cancelada");

    public Task<bool> AssumirAsync(long id, long idUsuario) =>
        TransicionarAsync(id, SituacaoSolicitacao.AguardandoCotacao, SituacaoSolicitacao.EmCotacao, idUsuario, "ASSUMIDA",
            campos: ", id_comprador = @idUsuario");

    public Task<bool> DevolverAsync(long id, string motivo, long idUsuario) =>
        TransicionarAsync(id, SituacaoSolicitacao.EmCotacao, SituacaoSolicitacao.AguardandoCotacao, idUsuario, "DEVOLVIDA_FILA", motivo,
            campos: ", id_comprador = NULL",
            filtro: " AND id_comprador = @idUsuario");

    public Task<bool> EnviarPropostasAsync(long id, long idUsuario) =>
        TransicionarAsync(id, SituacaoSolicitacao.EmCotacao, SituacaoSolicitacao.AguardandoEscolha, idUsuario, "PROPOSTAS_ENVIADAS",
            filtro: " AND id_comprador = @idUsuario",
            notificacao: NotificarSolicitante, tituloNotificacao: "Propostas prontas para sua escolha");

    public Task<bool> PedirCotacoesAsync(long id, string motivo, long idUsuario) =>
        TransicionarAsync(id, SituacaoSolicitacao.AguardandoEscolha, SituacaoSolicitacao.EmCotacao, idUsuario, "MAIS_COTACOES", motivo,
            filtro: " AND id_solicitante = @idUsuario",
            notificacao: NotificarComprador, tituloNotificacao: "Solicitante pediu mais cotações");

    private async Task<bool> TransicionarAsync(long id, char de, char para, long idUsuario, string acao, string? detalhes = null,
        string campos = "", string filtro = "", string? notificacao = null, string? tituloNotificacao = null)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new { id, idUsuario, detalhes, de = de.ToString(), para = para.ToString(), titulo = tituloNotificacao };

        var alteradas = await conexao.ExecuteAsync(
            $"UPDATE cmp_solicitacao SET situacao = @para{campos} WHERE id = @id AND situacao = @de{filtro}", parametros, transacao);

        if (alteradas == 0)
            return false;

        if (notificacao is not null)
            await conexao.ExecuteAsync(notificacao, parametros, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, acao, idUsuario, detalhes);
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
