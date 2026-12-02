using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Domain;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Ordens;

public class OrdensRepository(NpgsqlDataSource dataSource) : IOrdensRepository
{
    private const string Entidade = "ORDEM";

    private const string SqlSelect = """
        SELECT o.id, o.numero, o.situacao, o.id_solicitacao, s.numero AS numero_solicitacao, s.titulo,
               o.id_filial, f.nome AS filial, o.id_fornecedor, coalesce(fo.nome_fantasia, fo.razao_social) AS fornecedor,
               o.id_comprador, uc.nome AS comprador, o.id_departamento, s.id_solicitante, o.valor_total, o.valor_aprovado,
               o.previsao_entrega, o.data_emissao, o.data_envio_fornecedor, o.data_resposta,
               d.nome AS departamento, o.email_fornecedor, o.contato_fornecedor, o.condicao_pagamento, o.forma_pagamento,
               o.valor_subtotal, o.valor_desconto, o.valor_frete, o.observacao, o.resposta_fornecedor,
               o.motivo_cancelamento, o.data_recebimento, ur.nome AS recebido_por,
               fo.razao_social AS razao_social_fornecedor, fo.documento AS documento_fornecedor, fo.telefone AS telefone_fornecedor,
               f.razao_social AS filial_razao_social, f.cnpj AS filial_cnpj, f.endereco AS filial_endereco,
               f.inscricao_estadual AS filial_ie, f.cidade AS filial_cidade, f.uf AS filial_uf, s.centro_custo,
               us.nome AS solicitante,
               CASE WHEN rv.situacao = 'A' THEN rv.decidido_por ELSE ap.nome END AS aprovado_por,
               CASE WHEN rv.situacao = 'A' THEN rv.data_decisao ELSE ap.data_decisao END AS data_aprovacao,
               rv.situacao AS revisao_situacao, rv.aprovador AS revisao_aprovador, rv.motivo AS revisao_motivo,
               rv.valor_anterior AS revisao_valor_anterior, rv.justificativa AS revisao_justificativa, rv.data_envio AS revisao_data_envio
          FROM cmp_ordem o
          JOIN cmp_solicitacao s ON s.id = o.id_solicitacao
          JOIN ger_filial f ON f.id = o.id_filial
          JOIN ger_departamento d ON d.id = o.id_departamento
          JOIN cmp_fornecedor fo ON fo.id = o.id_fornecedor
          JOIN ger_usuario uc ON uc.id = o.id_comprador
          LEFT JOIN ger_usuario ur ON ur.id = o.recebido_por
          JOIN ger_usuario us ON us.id = s.id_solicitante
          LEFT JOIN LATERAL (SELECT u.nome, a.data_decisao
                               FROM cmp_aprovacao a
                               JOIN ger_usuario u ON u.id = coalesce(a.id_decidido_por, a.id_aprovador)
                              WHERE a.id_solicitacao = s.id AND a.situacao = 'A'
                              ORDER BY a.nivel DESC
                              LIMIT 1) ap ON TRUE
          LEFT JOIN LATERAL (SELECT r.situacao, ua.nome AS aprovador, ud.nome AS decidido_por, r.motivo, r.valor_anterior,
                                    r.justificativa, r.data_envio, r.data_decisao
                               FROM cmp_ordem_revisao r
                               JOIN ger_usuario ua ON ua.id = r.id_aprovador
                               LEFT JOIN ger_usuario ud ON ud.id = coalesce(r.id_decidido_por, r.id_aprovador)
                              WHERE r.id_ordem = o.id
                              ORDER BY r.id DESC
                              LIMIT 1) rv ON TRUE
        """;

    private static readonly System.Globalization.CultureInfo PtBr = new("pt-BR");

    private const string SqlItens = """
        SELECT id, sequencia, descricao, quantidade, unidade, valor_unitario, valor_desconto, valor_total, marca_modelo,
               quantidade_confirmada, prazo_entrega, marca_modelo_fornecedor, observacao_fornecedor
          FROM cmp_ordem_item
         WHERE id_ordem = @id
         ORDER BY sequencia
        """;

    private const string NotificarEnvolvidos = """
        INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
        SELECT DISTINCT destino, @titulo, 'OC-' || lpad(o.numero::text, 6, '0') || ' · ' || s.titulo, '/ordens/' || o.id
          FROM cmp_ordem o
          JOIN cmp_solicitacao s ON s.id = o.id_solicitacao
         CROSS JOIN LATERAL (VALUES (o.id_comprador), (s.id_solicitante)) AS d(destino)
         WHERE o.id = @id AND destino IS DISTINCT FROM @idUsuario
        """;

    private const string RevogarLinks = "UPDATE cmp_ordem_link SET revogado = TRUE WHERE id_ordem = @id AND NOT revogado";

    public async Task<OrdemCriadaDto?> EmitirAsync(long idSolicitacao, DateTime? previsaoEntrega, string? observacao, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new
        {
            idSolicitacao,
            idUsuario,
            observacao,
            previsaoEntrega = previsaoEntrega?.Date,
            hoje = DateTime.Today,
            aprovada = SituacaoSolicitacao.Aprovada.ToString(),
            ordemEmitida = SituacaoSolicitacao.OrdemEmitida.ToString(),
            nivelAprovado = SituacaoAprovacao.Aprovada.ToString()
        };

        var travada = await conexao.ExecuteScalarAsync<long?>(
            "SELECT id FROM cmp_solicitacao WHERE id = @idSolicitacao AND situacao = @aprovada FOR UPDATE", parametros, transacao);
        if (travada is null)
            return null;

        var criada = await conexao.QuerySingleAsync<OrdemCriadaDto>("""
            INSERT INTO cmp_ordem (id_solicitacao, id_cotacao, id_fornecedor, id_filial, id_departamento, id_comprador,
                                   email_fornecedor, contato_fornecedor, condicao_pagamento, forma_pagamento,
                                   valor_subtotal, valor_desconto, valor_frete, valor_total, valor_aprovado,
                                   previsao_entrega, observacao)
            SELECT s.id, c.id, c.id_fornecedor, s.id_filial, s.id_departamento, @idUsuario,
                   fo.email, fo.contato, c.condicao_pagamento, c.forma_pagamento,
                   c.valor_subtotal, c.valor_desconto, c.valor_frete, c.valor_total, a.valor,
                   coalesce(@previsaoEntrega, CAST(@hoje AS date) + coalesce(c.prazo_entrega_dias, 0)), @observacao
              FROM cmp_solicitacao s
              JOIN cmp_cotacao c ON c.id = s.id_cotacao_escolhida
              JOIN cmp_fornecedor fo ON fo.id = c.id_fornecedor
              JOIN LATERAL (SELECT valor FROM cmp_aprovacao
                             WHERE id_solicitacao = s.id AND situacao = @nivelAprovado
                             ORDER BY nivel DESC LIMIT 1) a ON TRUE
             WHERE s.id = @idSolicitacao
            RETURNING id, numero
            """, parametros, transacao);

        await conexao.ExecuteAsync("""
            INSERT INTO cmp_ordem_item (id_ordem, id_solicitacao_item, sequencia, descricao, quantidade, unidade,
                                        valor_unitario, valor_desconto, valor_total, marca_modelo)
            SELECT @Id, si.id, row_number() OVER (ORDER BY si.sequencia), si.descricao, ci.quantidade, si.unidade,
                   ci.valor_unitario, ci.valor_desconto, ci.valor_total, ci.marca_modelo
              FROM cmp_ordem o
              JOIN cmp_cotacao_item ci ON ci.id_cotacao = o.id_cotacao AND ci.disponivel
              JOIN cmp_solicitacao_item si ON si.id = ci.id_solicitacao_item
             WHERE o.id = @Id
            """, criada, transacao);

        await conexao.ExecuteAsync(
            "UPDATE cmp_solicitacao SET situacao = @ordemEmitida WHERE id = @idSolicitacao", parametros, transacao);

        await conexao.ExecuteAsync(NotificarEnvolvidos, new { id = criada.Id, idUsuario = (long?)idUsuario, titulo = "Ordem de compra emitida" }, transacao);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, criada.Id, "CRIACAO", idUsuario);
        await Auditoria.RegistrarAsync(conexao, transacao, "SOLICITACAO", idSolicitacao, "OC_EMITIDA", idUsuario, $"OC-{criada.Numero:D6}");
        await transacao.CommitAsync();
        return criada;
    }

    public async Task<OrdemDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var ordem = await conexao.QueryFirstOrDefaultAsync<OrdemDto>($"{SqlSelect} WHERE o.id = @id", new { id });
        if (ordem is not null)
            ordem.Itens = (await conexao.QueryAsync<OrdemItemDto>(SqlItens, new { id })).ToList();
        return ordem;
    }

    public async Task<IEnumerable<OrdemResumoDto>> ListarAsync(long idUsuario, char? situacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OrdemResumoDto>($"""
            {SqlSelect}
             WHERE (s.id_solicitante = @idUsuario
                    OR EXISTS (SELECT 1 FROM ger_usuario_modulo um
                                WHERE um.id_usuario = @idUsuario AND um.id_filial = o.id_filial AND um.id_modulo = {Modulos.Ordens}))
               AND (CAST(@situacao AS text) IS NULL OR o.situacao = CAST(@situacao AS text))
             ORDER BY o.id DESC
             LIMIT 200
            """, new { idUsuario, situacao = situacao?.ToString() });
    }

    public async Task<bool> EditarAsync(long id, OrdemDadosInput dados, decimal valorTotal, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE cmp_ordem
               SET email_fornecedor = @EmailFornecedor, contato_fornecedor = @ContatoFornecedor,
                   condicao_pagamento = @CondicaoPagamento, forma_pagamento = @FormaPagamento,
                   valor_desconto = @ValorDesconto, valor_frete = @ValorFrete, valor_total = @valorTotal,
                   previsao_entrega = @PrevisaoEntrega, observacao = @Observacao
             WHERE id = @id AND situacao = @emitida
            """, new
            {
                id,
                valorTotal,
                dados.EmailFornecedor,
                dados.ContatoFornecedor,
                dados.CondicaoPagamento,
                dados.FormaPagamento,
                dados.ValorDesconto,
                dados.ValorFrete,
                PrevisaoEntrega = dados.PrevisaoEntrega?.Date,
                dados.Observacao,
                emitida = SituacaoOrdem.Emitida.ToString()
            }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "ALTERACAO", idUsuario, $"Novo total {valorTotal.ToString("C", PtBr)}");
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> RevisarAsync(long id, OrdemDadosInput dados, decimal valorTotal, EnvioRevisao envio, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new
        {
            id,
            valorTotal,
            idUsuario,
            dados.EmailFornecedor,
            dados.ContatoFornecedor,
            dados.CondicaoPagamento,
            dados.FormaPagamento,
            dados.ValorDesconto,
            dados.ValorFrete,
            PrevisaoEntrega = dados.PrevisaoEntrega?.Date,
            dados.Observacao,
            envio.IdAprovador,
            envio.ValorAlcada,
            envio.Motivo,
            emitida = SituacaoOrdem.Emitida.ToString(),
            emAprovacao = SituacaoOrdem.EmAprovacao.ToString()
        };

        var anterior = await conexao.QueryFirstOrDefaultAsync<(decimal ValorAprovado, string Dados)?>("""
            SELECT valor_aprovado,
                   jsonb_build_object('email_fornecedor', email_fornecedor, 'contato_fornecedor', contato_fornecedor,
                                      'condicao_pagamento', condicao_pagamento, 'forma_pagamento', forma_pagamento,
                                      'valor_desconto', valor_desconto, 'valor_frete', valor_frete, 'valor_total', valor_total,
                                      'previsao_entrega', previsao_entrega, 'observacao', observacao)::text
              FROM cmp_ordem
             WHERE id = @id AND situacao = @emitida
               FOR UPDATE
            """, parametros, transacao);

        if (anterior is not { } atual)
            return false;

        await conexao.ExecuteAsync("""
            UPDATE cmp_ordem
               SET email_fornecedor = @EmailFornecedor, contato_fornecedor = @ContatoFornecedor,
                   condicao_pagamento = @CondicaoPagamento, forma_pagamento = @FormaPagamento,
                   valor_desconto = @ValorDesconto, valor_frete = @ValorFrete, valor_total = @valorTotal,
                   previsao_entrega = @PrevisaoEntrega, observacao = @Observacao, situacao = @emAprovacao
             WHERE id = @id
            """, parametros, transacao);

        await conexao.ExecuteAsync("""
            INSERT INTO cmp_ordem_revisao (id_ordem, id_solicitante, id_aprovador, valor_anterior, valor, valor_alcada_snapshot, motivo, dados_anteriores)
            VALUES (@id, @idUsuario, @IdAprovador, @valorAprovado, @valorTotal, @ValorAlcada, @Motivo, CAST(@dadosAnteriores AS jsonb))
            """, new { id, idUsuario, envio.IdAprovador, valorAprovado = atual.ValorAprovado, valorTotal, envio.ValorAlcada, envio.Motivo, dadosAnteriores = atual.Dados },
            transacao);

        await conexao.ExecuteAsync("""
            INSERT INTO ger_notificacao (id_usuario, titulo, mensagem, link)
            SELECT @IdAprovador, 'Revisão de OC para aprovar', 'OC-' || lpad(o.numero::text, 6, '0') || ' · ' || s.titulo, '/aprovacoes'
              FROM cmp_ordem o
              JOIN cmp_solicitacao s ON s.id = o.id_solicitacao
             WHERE o.id = @id
            """, parametros, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "REVISAO_ENVIADA", idUsuario,
            $"Total de {atual.ValorAprovado.ToString("C", PtBr)} para {valorTotal.ToString("C", PtBr)}. Motivo: {envio.Motivo}");
        await transacao.CommitAsync();
        return true;
    }

    public async Task<RevisaoOrdemDto?> ObterRevisaoPendenteAsync(long idOrdem)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<RevisaoOrdemDto>(
            "SELECT id, id_ordem, id_solicitante, id_aprovador, valor FROM cmp_ordem_revisao WHERE id_ordem = @idOrdem AND situacao = @pendente",
            new { idOrdem, pendente = SituacaoAprovacao.Pendente.ToString() });
    }

    public async Task<bool> DecidirRevisaoAsync(DecisaoRevisao decisao, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new
        {
            decisao.IdRevisao,
            decisao.Justificativa,
            idUsuario,
            para = (decisao.Aprovada ? SituacaoAprovacao.Aprovada : SituacaoAprovacao.Reprovada).ToString(),
            pendente = SituacaoAprovacao.Pendente.ToString(),
            emitida = SituacaoOrdem.Emitida.ToString(),
            emAprovacao = SituacaoOrdem.EmAprovacao.ToString()
        };

        var idOrdem = await conexao.ExecuteScalarAsync<long?>("""
            UPDATE cmp_ordem_revisao
               SET situacao = @para, id_decidido_por = @idUsuario, justificativa = @Justificativa, data_decisao = now()
             WHERE id = @IdRevisao AND situacao = @pendente
            RETURNING id_ordem
            """, parametros, transacao);

        var ordem = idOrdem is null ? 0 : await conexao.ExecuteAsync(decisao.Aprovada
            ? "UPDATE cmp_ordem SET valor_aprovado = valor_total, situacao = @emitida WHERE id = (SELECT id_ordem FROM cmp_ordem_revisao WHERE id = @IdRevisao) AND situacao = @emAprovacao"
            : """
              UPDATE cmp_ordem o
                 SET email_fornecedor = r.dados_anteriores->>'email_fornecedor',
                     contato_fornecedor = r.dados_anteriores->>'contato_fornecedor',
                     condicao_pagamento = r.dados_anteriores->>'condicao_pagamento',
                     forma_pagamento = r.dados_anteriores->>'forma_pagamento',
                     valor_desconto = (r.dados_anteriores->>'valor_desconto')::numeric,
                     valor_frete = (r.dados_anteriores->>'valor_frete')::numeric,
                     valor_total = (r.dados_anteriores->>'valor_total')::numeric,
                     previsao_entrega = (r.dados_anteriores->>'previsao_entrega')::date,
                     observacao = r.dados_anteriores->>'observacao',
                     situacao = @emitida
                FROM cmp_ordem_revisao r
               WHERE r.id = @IdRevisao AND o.id = r.id_ordem AND o.situacao = @emAprovacao
              """, parametros, transacao);

        if (ordem == 0)
        {
            await transacao.RollbackAsync();
            return false;
        }

        await conexao.ExecuteAsync(NotificarEnvolvidos, new
        {
            id = idOrdem!.Value,
            idUsuario = (long?)idUsuario,
            titulo = decisao.Aprovada ? "Revisão da OC aprovada" : "Revisão da OC reprovada"
        }, transacao);

        var detalhes = string.Join(". ", new[]
        {
            decisao.IdAprovadorSubstituido is { } substituido ? $"Decidido no lugar do aprovador {substituido}" : null,
            decisao.Aprovada ? null : "Condições anteriores restauradas",
            decisao.Justificativa
        }.Where(d => d is not null));

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, idOrdem.Value,
            decisao.Aprovada ? "REVISAO_APROVADA" : "REVISAO_REPROVADA", idUsuario, detalhes.Length == 0 ? null : detalhes);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<IEnumerable<RevisaoPendenteDto>> ListarRevisoesPendentesAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<RevisaoPendenteDto>($"""
            {SqlSolicitacao.Subordinados}
            SELECT r.id AS id_revisao, o.id AS id_ordem, o.numero, s.titulo, coalesce(fo.nome_fantasia, fo.razao_social) AS fornecedor,
                   f.nome AS filial, d.nome AS departamento, us.nome AS solicitante, r.valor_anterior, r.valor, r.motivo,
                   r.id_aprovador, ua.nome AS aprovador, (r.id_aprovador <> @idUsuario) AS como_superior, r.data_envio
              FROM cmp_ordem_revisao r
              JOIN cmp_ordem o ON o.id = r.id_ordem
              JOIN cmp_solicitacao s ON s.id = o.id_solicitacao
              JOIN cmp_fornecedor fo ON fo.id = o.id_fornecedor
              JOIN ger_filial f ON f.id = o.id_filial
              JOIN ger_departamento d ON d.id = o.id_departamento
              JOIN ger_usuario us ON us.id = r.id_solicitante
              JOIN ger_usuario ua ON ua.id = r.id_aprovador
             WHERE r.situacao = @pendente
               AND r.id_solicitante <> @idUsuario
               AND (r.id_aprovador = @idUsuario
                    OR (r.id_aprovador IN (SELECT id FROM subordinados)
                        AND EXISTS (SELECT 1 FROM cmp_alcada al
                                     WHERE al.id_usuario = @idUsuario AND al.id_departamento = o.id_departamento
                                       AND al.id_filial = o.id_filial AND al.ativo AND al.valor_alcada >= r.valor)))
             ORDER BY r.data_envio
            """, new { idUsuario, pendente = SituacaoAprovacao.Pendente.ToString() });
    }

    public Task<bool> EnviarAsync(long id, char situacaoAtual, string tokenHash, string email, DateTime expiraEm, long idUsuario, string detalhes) =>
        TransicionarAsync(id, situacaoAtual, SituacaoOrdem.EnviadaFornecedor, idUsuario,
            situacaoAtual == SituacaoOrdem.Emitida ? "ENVIO_FORNECEDOR" : "REENVIO_FORNECEDOR", detalhes,
            campos: ", data_envio_fornecedor = now()",
            extras: new { tokenHash, email, expiraEm },
            comandos:
            [
                RevogarLinks,
                """
                INSERT INTO cmp_ordem_link (id_ordem, token_hash, email_destino, expira_em, criado_por)
                VALUES (@id, @tokenHash, @email, @expiraEm, @idUsuario)
                """
            ]);

    public Task<bool> AceitarDivergenciaAsync(long id, long idUsuario) =>
        TransicionarAsync(id, SituacaoOrdem.ConfirmadaComDivergencia, SituacaoOrdem.Confirmada, idUsuario, "DIVERGENCIA_ACEITA",
            tituloNotificacao: "Divergência da OC aceita");

    public Task<bool> ReceberAsync(long id, long idUsuario) =>
        TransicionarAsync(id, SituacaoOrdem.Confirmada, SituacaoOrdem.Recebida, idUsuario, "RECEBIMENTO",
            campos: ", data_recebimento = now(), recebido_por = @idUsuario",
            comandos: ["UPDATE cmp_solicitacao SET data_conclusao = now() WHERE id = (SELECT id_solicitacao FROM cmp_ordem WHERE id = @id)"],
            tituloNotificacao: "Entrega recebida");

    public Task<bool> CancelarAsync(long id, char situacaoAtual, string motivo, long idUsuario) =>
        TransicionarAsync(id, situacaoAtual, SituacaoOrdem.Cancelada, idUsuario, "CANCELAMENTO", motivo,
            campos: ", motivo_cancelamento = @detalhes",
            extras: new
            {
                ordemEmitida = SituacaoSolicitacao.OrdemEmitida.ToString(),
                aprovada = SituacaoSolicitacao.Aprovada.ToString()
            },
            comandos:
            [
                RevogarLinks,
                """
                UPDATE cmp_solicitacao SET situacao = @aprovada
                 WHERE id = (SELECT id_solicitacao FROM cmp_ordem WHERE id = @id) AND situacao = @ordemEmitida
                """
            ],
            tituloNotificacao: "Ordem de compra cancelada");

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

    public async Task<LinkFornecedorInfo?> ObterLinkAsync(string tokenHash)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<LinkFornecedorInfo>(
            "SELECT id, id_ordem, revogado, expira_em, data_resposta FROM cmp_ordem_link WHERE token_hash = @tokenHash",
            new { tokenHash });
    }

    public async Task RegistrarAcessoAsync(long idLink)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync(
            "UPDATE cmp_ordem_link SET primeiro_acesso = coalesce(primeiro_acesso, now()), ultimo_acesso = now() WHERE id = @idLink",
            new { idLink });
    }

    public async Task<OrdemPublicaDto?> ObterPublicaAsync(long idOrdem)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var ordem = await conexao.QueryFirstOrDefaultAsync<OrdemPublicaDto>("""
            SELECT o.numero, o.situacao, f.razao_social AS filial_razao_social, f.nome AS filial_nome, f.cnpj AS filial_cnpj,
                   f.endereco AS filial_endereco, f.email_nf AS filial_email_nf, fo.razao_social AS fornecedor,
                   o.contato_fornecedor, o.condicao_pagamento, o.forma_pagamento, o.previsao_entrega,
                   o.valor_subtotal, o.valor_desconto, o.valor_frete, o.valor_total, o.observacao, o.resposta_fornecedor
              FROM cmp_ordem o
              JOIN ger_filial f ON f.id = o.id_filial
              JOIN cmp_fornecedor fo ON fo.id = o.id_fornecedor
             WHERE o.id = @id
            """, new { id = idOrdem });

        if (ordem is not null)
            ordem.Itens = (await conexao.QueryAsync<OrdemItemDto>(SqlItens, new { id = idOrdem })).ToList();
        return ordem;
    }

    public async Task<bool> ResponderAsync(long idLink, long idOrdem, char situacao, RespostaFornecedorInput resposta, string? ip)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var linkUsado = await conexao.ExecuteAsync("""
            UPDATE cmp_ordem_link SET data_resposta = now(), ip_resposta = @ip
             WHERE id = @idLink AND data_resposta IS NULL AND NOT revogado AND expira_em > now()
            """, new { idLink, ip }, transacao);

        var ordem = linkUsado == 0 ? 0 : await conexao.ExecuteAsync("""
            UPDATE cmp_ordem SET situacao = @situacao, data_resposta = now(), resposta_fornecedor = @Motivo
             WHERE id = @id AND situacao = @enviada
            """, new
            {
                id = idOrdem,
                situacao = situacao.ToString(),
                resposta.Motivo,
                enviada = SituacaoOrdem.EnviadaFornecedor.ToString()
            }, transacao);

        if (ordem == 0)
        {
            await transacao.RollbackAsync();
            return false;
        }

        await conexao.ExecuteAsync("""
            UPDATE cmp_ordem_item
               SET quantidade_confirmada = @QuantidadeConfirmada, prazo_entrega = @PrazoEntrega,
                   marca_modelo_fornecedor = @MarcaModelo, observacao_fornecedor = @Observacao
             WHERE id = @IdItem AND id_ordem = @idOrdem
            """, (resposta.Itens ?? []).Select(i => new
            {
                idOrdem,
                i.IdItem,
                i.QuantidadeConfirmada,
                PrazoEntrega = i.PrazoEntrega?.Date,
                i.MarcaModelo,
                i.Observacao
            }), transacao);

        var titulo = situacao switch
        {
            SituacaoOrdem.Confirmada => "Fornecedor confirmou a OC",
            SituacaoOrdem.ConfirmadaComDivergencia => "Fornecedor confirmou a OC com divergência",
            _ => "Fornecedor recusou a OC"
        };
        await conexao.ExecuteAsync(NotificarEnvolvidos, new { id = idOrdem, idUsuario = (long?)null, titulo }, transacao);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, idOrdem, $"RESPOSTA_FORNECEDOR_{situacao}", null,
            resposta.Motivo, $"FORNECEDOR {ip}");
        await transacao.CommitAsync();
        return true;
    }

    private async Task<bool> TransicionarAsync(long id, char de, char para, long idUsuario, string acao, string? detalhes = null,
        string campos = "", object? extras = null, string[]? comandos = null, string? tituloNotificacao = null)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = new DynamicParameters(extras);
        parametros.AddDynamicParams(new
        {
            id,
            idUsuario = (long?)idUsuario,
            detalhes,
            de = de.ToString(),
            para = para.ToString(),
            titulo = tituloNotificacao
        });

        var alteradas = await conexao.ExecuteAsync(
            $"UPDATE cmp_ordem SET situacao = @para{campos} WHERE id = @id AND situacao = @de", parametros, transacao);

        if (alteradas == 0)
            return false;

        foreach (var comando in comandos ?? [])
            await conexao.ExecuteAsync(comando, parametros, transacao);

        if (tituloNotificacao is not null)
            await conexao.ExecuteAsync(NotificarEnvolvidos, parametros, transacao);

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, acao, idUsuario, detalhes);
        await transacao.CommitAsync();
        return true;
    }
}
