using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Aprovacoes;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Domain;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Aprovacoes;

public class AprovacoesRepository(NpgsqlDataSource dataSource) : IAprovacoesRepository
{
    private const string Entidade = "SOLICITACAO";

    private const string SqlRota = """
        SELECT a.id, a.id_solicitacao, a.id_cotacao, a.nivel, a.id_aprovador, ua.nome AS aprovador,
               a.id_decidido_por, ud.nome AS decidido_por, a.valor, a.valor_alcada_snapshot, a.situacao,
               a.justificativa, a.data_envio, a.data_decisao
          FROM cmp_aprovacao a
          JOIN ger_usuario ua ON ua.id = a.id_aprovador
          LEFT JOIN ger_usuario ud ON ud.id = a.id_decidido_por
        """;

    private const string Notificar = $"""
        INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
        SELECT DISTINCT destino, @titulo, {SqlSolicitacao.Mensagem}, @link || s.id
          FROM cmp_solicitacao s
         CROSS JOIN LATERAL (VALUES (s.id_solicitante), (s.id_comprador)) AS d(destino)
         WHERE s.id = @id AND destino IS NOT NULL AND destino <> @idUsuario
        """;

    public async Task<IEnumerable<AprovadorElegivelDto>> ListarElegiveisAsync(long idDepartamento, long idFilial, decimal valor, long idSolicitante)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<AprovadorElegivelDto>("""
            SELECT al.id_usuario, u.nome, al.valor_alcada
              FROM cmp_alcada al
              JOIN ger_usuario u ON u.id = al.id_usuario AND u.ativo
             WHERE al.id_departamento = @idDepartamento AND al.id_filial = @idFilial
               AND al.ativo AND al.valor_alcada >= @valor AND al.id_usuario <> @idSolicitante
             ORDER BY al.valor_alcada, u.nome
            """, new { idDepartamento, idFilial, valor, idSolicitante });
    }

    public async Task<decimal?> ObterAlcadaSuficienteAsync(long idUsuario, long idDepartamento, long idFilial, decimal valor)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<decimal?>("""
            SELECT al.valor_alcada
              FROM cmp_alcada al
              JOIN ger_usuario u ON u.id = al.id_usuario AND u.ativo
             WHERE al.id_usuario = @idUsuario AND al.id_departamento = @idDepartamento AND al.id_filial = @idFilial
               AND al.ativo AND al.valor_alcada >= @valor
            """, new { idUsuario, idDepartamento, idFilial, valor });
    }

    public async Task<bool> EhSuperiorAsync(long idUsuario, long idAprovador)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            $"{SqlSolicitacao.Subordinados} SELECT EXISTS (SELECT 1 FROM subordinados WHERE id = @idAprovador)",
            new { idUsuario, idAprovador });
    }

    public async Task<AprovacaoDto?> ObterPendenteAsync(long idSolicitacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<AprovacaoDto>(
            $"{SqlRota} WHERE a.id_solicitacao = @idSolicitacao AND a.situacao = @pendente ORDER BY a.nivel LIMIT 1",
            new { idSolicitacao, pendente = SituacaoAprovacao.Pendente.ToString() });
    }

    public async Task<List<AprovacaoDto>> ListarRotaAsync(long idSolicitacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return (await conexao.QueryAsync<AprovacaoDto>(
            $"{SqlRota} WHERE a.id_solicitacao = @idSolicitacao ORDER BY a.nivel", new { idSolicitacao })).ToList();
    }

    public async Task<IEnumerable<AprovacaoPendenteDto>> ListarPendentesAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<AprovacaoPendenteDto>($"""
            {SqlSolicitacao.Subordinados}
            SELECT {SqlSolicitacao.Colunas},
                   a.id AS id_aprovacao, a.valor, coalesce(fo.nome_fantasia, fo.razao_social) AS fornecedor,
                   a.id_aprovador, ua.nome AS aprovador, (a.id_aprovador <> @idUsuario) AS como_superior,
                   a.data_envio AS data_envio_aprovacao
            {SqlSolicitacao.From}
              JOIN cmp_aprovacao a ON a.id_solicitacao = s.id AND a.situacao = @pendente
              JOIN ger_usuario ua ON ua.id = a.id_aprovador
              JOIN cmp_cotacao c ON c.id = a.id_cotacao
              JOIN cmp_fornecedor fo ON fo.id = c.id_fornecedor
             WHERE s.situacao = @emAprovacao
               AND s.id_solicitante <> @idUsuario
               AND (a.id_aprovador = @idUsuario
                    OR (a.id_aprovador IN (SELECT id FROM subordinados)
                        AND EXISTS (SELECT 1 FROM cmp_alcada al
                                     WHERE al.id_usuario = @idUsuario AND al.id_departamento = s.id_departamento
                                       AND al.id_filial = s.id_filial AND al.ativo AND al.valor_alcada >= a.valor)))
             ORDER BY a.data_envio
            """, new
            {
                idUsuario,
                pendente = SituacaoAprovacao.Pendente.ToString(),
                emAprovacao = SituacaoSolicitacao.EmAprovacao.ToString()
            });
    }

    public async Task<IEnumerable<AprovacaoGeralDto>> ListarGeralAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<AprovacaoGeralDto>($"""
            SELECT {SqlSolicitacao.Colunas},
                   a.id AS id_aprovacao, a.valor, coalesce(fo.nome_fantasia, fo.razao_social) AS fornecedor,
                   a.id_aprovador, ua.nome AS aprovador, FALSE AS como_superior, a.data_envio AS data_envio_aprovacao,
                   a.situacao AS decisao, ud.nome AS decidido_por, a.data_decisao, a.justificativa
            {SqlSolicitacao.From}
              JOIN LATERAL (SELECT * FROM cmp_aprovacao x WHERE x.id_solicitacao = s.id AND x.situacao <> 'I'
                             ORDER BY x.data_envio DESC, x.nivel DESC LIMIT 1) a ON TRUE
              JOIN ger_usuario ua ON ua.id = a.id_aprovador
              LEFT JOIN ger_usuario ud ON ud.id = a.id_decidido_por
              JOIN cmp_cotacao c ON c.id = a.id_cotacao
              JOIN cmp_fornecedor fo ON fo.id = c.id_fornecedor
             WHERE EXISTS (SELECT 1 FROM ger_usuario_modulo um
                            WHERE um.id_usuario = @idUsuario AND um.id_filial = s.id_filial AND um.id_modulo = {Modulos.VisaoGeral})
             ORDER BY coalesce(a.data_decisao, a.data_envio) DESC
             LIMIT 500
            """, new { idUsuario });
    }

    public async Task<bool> EnviarParaAprovacaoAsync(EnvioAprovacao envio, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_solicitacao
               SET situacao = @emAprovacao, id_cotacao_escolhida = @IdCotacao, motivo_escolha = @MotivoEscolha
             WHERE id = @IdSolicitacao AND situacao = @aguardandoEscolha AND id_solicitante = @idUsuario
            """, new
            {
                envio.IdSolicitacao,
                envio.IdCotacao,
                envio.MotivoEscolha,
                idUsuario,
                emAprovacao = SituacaoSolicitacao.EmAprovacao.ToString(),
                aguardandoEscolha = SituacaoSolicitacao.AguardandoEscolha.ToString()
            }, transacao);

        if (alteradas == 0)
            return false;

        await conexao.ExecuteAsync("""
            INSERT INTO cmp_aprovacao (id_solicitacao, id_cotacao, nivel, id_aprovador, valor, valor_alcada_snapshot)
            VALUES (@IdSolicitacao, @IdCotacao,
                    (SELECT coalesce(max(nivel), 0) + 1 FROM cmp_aprovacao WHERE id_solicitacao = @IdSolicitacao),
                    @IdAprovador, @Valor, @ValorAlcada)
            """, envio, transacao);

        await conexao.ExecuteAsync($"""
            INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
            SELECT @IdAprovador, 'Aprovação pendente', {SqlSolicitacao.Mensagem}, '/aprovacoes/' || s.id
              FROM cmp_solicitacao s
             WHERE s.id = @IdSolicitacao
            """, envio, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, envio.IdSolicitacao, "ENVIO_APROVACAO", idUsuario,
            $"Proposta {envio.IdCotacao}, valor {envio.Valor:N2}, aprovador {envio.IdAprovador}"
            + (envio.MotivoEscolha is null ? "" : $". Motivo da escolha: {envio.MotivoEscolha}"));
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> DecidirAsync(Decisao decisao, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new
        {
            id = decisao.IdSolicitacao,
            decisao.IdAprovacao,
            decisao.Justificativa,
            idUsuario,
            nivelPara = (decisao.Aprovada ? SituacaoAprovacao.Aprovada : SituacaoAprovacao.Reprovada).ToString(),
            solicitacaoPara = (decisao.Aprovada ? SituacaoSolicitacao.Aprovada : SituacaoSolicitacao.Reprovada).ToString(),
            pendente = SituacaoAprovacao.Pendente.ToString(),
            ignorada = SituacaoAprovacao.Ignorada.ToString(),
            emAprovacao = SituacaoSolicitacao.EmAprovacao.ToString(),
            titulo = decisao.Aprovada ? "Solicitação aprovada" : "Solicitação reprovada",
            link = "/solicitacoes/"
        };

        var nivel = await conexao.ExecuteAsync("""
            UPDATE cmp_aprovacao
               SET situacao = @nivelPara, id_decidido_por = @idUsuario, justificativa = @Justificativa, data_decisao = now()
             WHERE id = @IdAprovacao AND situacao = @pendente
            """, parametros, transacao);

        var solicitacao = nivel == 0 ? 0 : await conexao.ExecuteAsync(
            "UPDATE cmp_solicitacao SET situacao = @solicitacaoPara WHERE id = @id AND situacao = @emAprovacao", parametros, transacao);

        if (solicitacao == 0)
        {
            await transacao.RollbackAsync();
            return false;
        }

        if (!decisao.Aprovada)
            await conexao.ExecuteAsync(
                "UPDATE cmp_aprovacao SET situacao = @ignorada WHERE id_solicitacao = @id AND situacao = @pendente", parametros, transacao);

        await conexao.ExecuteAsync(Notificar, parametros, transacao);

        var detalhes = string.Join(". ", new[]
        {
            decisao.IdAprovadorSubstituido is { } substituido ? $"Decidido no lugar do aprovador {substituido}" : null,
            decisao.Justificativa
        }.Where(d => d is not null));

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, decisao.IdSolicitacao,
            decisao.Aprovada ? "APROVACAO" : "REPROVACAO", idUsuario, detalhes.Length == 0 ? null : detalhes);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> PuxarDeVoltaAsync(long idSolicitacao, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new
        {
            id = idSolicitacao,
            idUsuario,
            emAprovacao = SituacaoSolicitacao.EmAprovacao.ToString(),
            aguardandoEscolha = SituacaoSolicitacao.AguardandoEscolha.ToString(),
            pendente = SituacaoAprovacao.Pendente.ToString(),
            ignorada = SituacaoAprovacao.Ignorada.ToString()
        };

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_solicitacao
               SET situacao = @aguardandoEscolha, id_cotacao_escolhida = NULL, motivo_escolha = NULL
             WHERE id = @id AND situacao = @emAprovacao AND id_solicitante = @idUsuario
            """, parametros, transacao);

        if (alteradas == 0)
            return false;

        await conexao.ExecuteAsync($"""
            INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
            SELECT a.id_aprovador, 'Solicitação retirada da aprovação', {SqlSolicitacao.Mensagem}, '/solicitacoes/' || s.id
              FROM cmp_aprovacao a
              JOIN cmp_solicitacao s ON s.id = a.id_solicitacao
             WHERE a.id_solicitacao = @id AND a.situacao = @pendente
            """, parametros, transacao);

        await conexao.ExecuteAsync(
            "UPDATE cmp_aprovacao SET situacao = @ignorada WHERE id_solicitacao = @id AND situacao = @pendente", parametros, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, idSolicitacao, "PUXADA_DE_VOLTA", idUsuario);
        await transacao.CommitAsync();
        return true;
    }
}
