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

    private const string SqlSelect = SqlSolicitacao.Select;

    private const string MensagemNotificacao = SqlSolicitacao.Mensagem;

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

    public async Task<SolicitacaoDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var solicitacao = await conexao.QueryFirstOrDefaultAsync<SolicitacaoDto>($"{SqlSelect} WHERE s.id = @id", new { id });
        if (solicitacao is null)
            return null;

        solicitacao.Itens = (await conexao.QueryAsync<SolicitacaoItemDto>("""
            SELECT i.id, i.sequencia, i.descricao, i.especificacao, i.quantidade, i.unidade, i.link, i.imagem, i.id_categoria, c.nome AS categoria
              FROM cmp_solicitacao_item i
              LEFT JOIN cmp_categoria c ON c.id = i.id_categoria
             WHERE i.id_solicitacao = @id
             ORDER BY i.sequencia
            """, new { id })).ToList();

        return solicitacao;
    }

    public async Task<IEnumerable<SolicitacaoResumoDto>> ListarDoSolicitanteAsync(long idUsuario, char? situacao, bool todasQueVe = false)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<SolicitacaoResumoDto>($"""
            {SqlSolicitacao.Subordinados}
            {SqlSelect}
             WHERE (s.id_solicitante = @idUsuario
                    OR (@todasQueVe AND s.situacao <> @rascunho
                        AND (EXISTS (SELECT 1 FROM ger_usuario_modulo um
                                       JOIN ger_filial f ON f.id = um.id_filial AND f.ativo
                                      WHERE um.id_usuario = @idUsuario AND um.id_filial = s.id_filial AND um.id_modulo IN ({Modulos.Cotacoes}, {Modulos.VisaoGeral}))
                             OR EXISTS (SELECT 1 FROM cmp_aprovacao ap
                                         WHERE ap.id_solicitacao = s.id
                                           AND (ap.id_aprovador = @idUsuario
                                                OR ap.id_decidido_por = @idUsuario
                                                OR ap.id_aprovador IN (SELECT id FROM subordinados))))))
               AND (CAST(@situacao AS text) IS NULL OR s.situacao = CAST(@situacao AS text))
             ORDER BY s.data_criacao DESC, s.id DESC
             LIMIT 200
            """, new { idUsuario, situacao = situacao?.ToString(), todasQueVe, rascunho = SituacaoSolicitacao.Rascunho.ToString() });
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
        return await conexao.ExecuteScalarAsync<bool>($"""
            {SqlSolicitacao.Subordinados}
            SELECT EXISTS (SELECT 1 FROM cmp_aprovacao
                            WHERE id_solicitacao = @id
                              AND (id_aprovador = @idUsuario
                                   OR id_decidido_por = @idUsuario
                                   OR id_aprovador IN (SELECT id FROM subordinados)))
            """, new { id, idUsuario });
    }

    public async Task<IEnumerable<HistoricoDto>> ListarHistoricoAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<HistoricoDto>("""
            SELECT l.data_hora, l.acao, u.nome AS usuario, l.detalhes
              FROM ger_log l
              LEFT JOIN ger_usuario u ON u.id = l.id_usuario
             WHERE l.entidade = @entidade AND l.id_registro = @id
             ORDER BY l.id
            """, new { id, entidade = Entidade });
    }

    public Task<bool> ReabrirAsync(long id, long idUsuario) =>
        TransicionarAsync(id, SituacaoSolicitacao.Reprovada, SituacaoSolicitacao.AguardandoEscolha, idUsuario, "REABERTA",
            campos: ", id_cotacao_escolhida = NULL, motivo_escolha = NULL",
            filtro: " AND id_solicitante = @idUsuario");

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

    public async Task<bool> RedistribuirAsync(long id, char situacaoAtual, long? idCompradorAtual, long idComprador, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        var parametros = new { id, idUsuario, idComprador, idCompradorAtual, de = situacaoAtual.ToString(), para = SituacaoSolicitacao.EmCotacao.ToString(), titulo = "Cotação redistribuída para você" };

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_solicitacao SET situacao = @para, id_comprador = @idComprador
             WHERE id = @id AND situacao = @de AND id_comprador IS NOT DISTINCT FROM @idCompradorAtual
            """, parametros, transacao);
        if (alteradas == 0)
            return false;

        var detalhes = await conexao.QuerySingleAsync<string>("""
            SELECT coalesce((SELECT nome FROM ger_usuario WHERE id = @idCompradorAtual), 'Fila de compras') || ' → ' || (SELECT nome FROM ger_usuario WHERE id = @idComprador)
            """, parametros, transacao);

        await conexao.ExecuteAsync($"""
            INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
            SELECT s.id_comprador, @titulo, {MensagemNotificacao}, '/cotacoes/' || s.id
              FROM cmp_solicitacao s
             WHERE s.id = @id AND s.id_comprador <> @idUsuario
            """, parametros, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "REDISTRIBUIDA", idUsuario, detalhes);
        await transacao.CommitAsync();
        return true;
    }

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
            INSERT INTO cmp_solicitacao_item (id_solicitacao, sequencia, descricao, especificacao, quantidade, unidade, link, imagem, id_categoria)
            VALUES (@idSolicitacao, @sequencia, @descricao, @especificacao, @quantidade, @unidade, @link, @imagem, @idCategoria)
            """, itens.Select((item, indice) => new
            {
                idSolicitacao,
                sequencia = indice + 1,
                descricao = item.Descricao.Trim(),
                especificacao = item.Especificacao,
                quantidade = item.Quantidade,
                unidade = item.Unidade.Trim().ToUpperInvariant(),
                link = string.IsNullOrWhiteSpace(item.Link) ? null : item.Link.Trim(),
                imagem = string.IsNullOrEmpty(item.Imagem) ? null : item.Imagem,
                idCategoria = item.IdCategoria
            }), transacao);
}
