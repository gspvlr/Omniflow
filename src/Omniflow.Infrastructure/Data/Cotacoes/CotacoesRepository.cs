using System.Data;
using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Cotacoes;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Domain;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Cotacoes;

public class CotacoesRepository(NpgsqlDataSource dataSource) : ICotacoesRepository
{
    private const string Entidade = "SOLICITACAO";

    private const string SqlCotacao = """
        SELECT c.id, c.id_solicitacao, c.id_fornecedor, coalesce(fo.nome_fantasia, fo.razao_social) AS fornecedor,
               c.condicao_pagamento, c.forma_pagamento, c.prazo_entrega_dias, c.validade,
               c.valor_subtotal, c.valor_desconto, c.valor_frete, c.valor_total, c.observacao, c.data_criacao
          FROM cmp_cotacao c
          JOIN cmp_fornecedor fo ON fo.id = c.id_fornecedor
        """;

    private const string SqlItens = """
        SELECT ci.id, ci.id_cotacao, ci.id_solicitacao_item, si.sequencia, si.descricao,
               si.quantidade AS quantidade_solicitada, si.unidade, ci.disponivel, ci.quantidade,
               ci.valor_unitario, ci.valor_desconto, ci.valor_total, ci.marca_modelo, ci.observacao
          FROM cmp_cotacao_item ci
          JOIN cmp_solicitacao_item si ON si.id = ci.id_solicitacao_item
        """;

    public async Task<bool> FornecedorAtivoAsync(long idFornecedor)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM cmp_fornecedor WHERE id = @idFornecedor AND ativo)", new { idFornecedor });
    }

    public async Task<long?> ObterIdPorFornecedorAsync(long idSolicitacao, long idFornecedor)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<long?>(
            "SELECT id FROM cmp_cotacao WHERE id_solicitacao = @idSolicitacao AND id_fornecedor = @idFornecedor",
            new { idSolicitacao, idFornecedor });
    }

    public async Task<CotacaoDto?> ObterAsync(long idCotacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var cotacao = await conexao.QueryFirstOrDefaultAsync<CotacaoDto>($"{SqlCotacao} WHERE c.id = @idCotacao", new { idCotacao });
        if (cotacao is not null)
            cotacao.Itens = (await conexao.QueryAsync<CotacaoItemDto>(
                $"{SqlItens} WHERE ci.id_cotacao = @idCotacao ORDER BY si.sequencia", new { idCotacao })).ToList();
        return cotacao;
    }

    public async Task<List<CotacaoDto>> ListarDaSolicitacaoAsync(long idSolicitacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var cotacoes = (await conexao.QueryAsync<CotacaoDto>(
            $"{SqlCotacao} WHERE c.id_solicitacao = @idSolicitacao ORDER BY c.valor_total, c.id", new { idSolicitacao })).ToList();

        var itens = (await conexao.QueryAsync<CotacaoItemDto>(
            $"{SqlItens} WHERE si.id_solicitacao = @idSolicitacao ORDER BY si.sequencia", new { idSolicitacao }))
            .ToLookup(i => i.IdCotacao);

        foreach (var cotacao in cotacoes)
            cotacao.Itens = itens[cotacao.Id].ToList();

        return cotacoes;
    }

    public async Task<long?> CriarAsync(long idSolicitacao, CotacaoCalculada proposta, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        if (!await TravarEmCotacaoAsync(conexao, transacao, idSolicitacao, idUsuario))
            return null;

        var parametros = Parametros(proposta);
        parametros.Add("idSolicitacao", idSolicitacao);
        parametros.Add("idUsuario", idUsuario);

        var idCotacao = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO cmp_cotacao (id_solicitacao, id_fornecedor, condicao_pagamento, forma_pagamento, prazo_entrega_dias,
                                     validade, valor_subtotal, valor_desconto, valor_frete, valor_total, observacao, criado_por)
            VALUES (@idSolicitacao, @IdFornecedor, @CondicaoPagamento, @FormaPagamento, @PrazoEntregaDias,
                    @Validade, @ValorSubtotal, @ValorDesconto, @ValorFrete, @ValorTotal, @Observacao, @idUsuario)
            RETURNING id
            """, parametros, transacao);

        await InserirItensAsync(conexao, transacao, idCotacao, proposta);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, idSolicitacao, "PROPOSTA_INCLUIDA", idUsuario,
            $"Proposta {idCotacao}, fornecedor {proposta.Dados.IdFornecedor}, total {proposta.ValorTotal:N2}");
        await transacao.CommitAsync();
        return idCotacao;
    }

    public async Task<bool> EditarAsync(long idCotacao, long idSolicitacao, CotacaoCalculada proposta, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        if (!await TravarEmCotacaoAsync(conexao, transacao, idSolicitacao, idUsuario))
            return false;

        var parametros = Parametros(proposta);
        parametros.Add("idCotacao", idCotacao);

        await conexao.ExecuteAsync("""
            UPDATE cmp_cotacao
               SET id_fornecedor = @IdFornecedor, condicao_pagamento = @CondicaoPagamento, forma_pagamento = @FormaPagamento,
                   prazo_entrega_dias = @PrazoEntregaDias, validade = @Validade, valor_subtotal = @ValorSubtotal,
                   valor_desconto = @ValorDesconto, valor_frete = @ValorFrete, valor_total = @ValorTotal, observacao = @Observacao
             WHERE id = @idCotacao
            """, parametros, transacao);

        await conexao.ExecuteAsync("DELETE FROM cmp_cotacao_item WHERE id_cotacao = @idCotacao", new { idCotacao }, transacao);
        await InserirItensAsync(conexao, transacao, idCotacao, proposta);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, idSolicitacao, "PROPOSTA_ALTERADA", idUsuario,
            $"Proposta {idCotacao}, total {proposta.ValorTotal:N2}");
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> ExcluirAsync(long idCotacao, long idSolicitacao, long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        if (!await TravarEmCotacaoAsync(conexao, transacao, idSolicitacao, idUsuario))
            return false;

        await conexao.ExecuteAsync("DELETE FROM cmp_cotacao WHERE id = @idCotacao", new { idCotacao }, transacao);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, idSolicitacao, "PROPOSTA_EXCLUIDA", idUsuario, $"Proposta {idCotacao}");
        await transacao.CommitAsync();
        return true;
    }

    private static async Task<bool> TravarEmCotacaoAsync(IDbConnection conexao, IDbTransaction transacao, long idSolicitacao, long idUsuario) =>
        await conexao.ExecuteScalarAsync<long?>("""
            SELECT id FROM cmp_solicitacao
             WHERE id = @idSolicitacao AND situacao = @emCotacao AND id_comprador = @idUsuario
               FOR UPDATE
            """, new { idSolicitacao, idUsuario, emCotacao = SituacaoSolicitacao.EmCotacao.ToString() }, transacao) is not null;

    private static DynamicParameters Parametros(CotacaoCalculada proposta) => new(new
    {
        proposta.Dados.IdFornecedor,
        proposta.Dados.CondicaoPagamento,
        proposta.Dados.FormaPagamento,
        proposta.Dados.PrazoEntregaDias,
        Validade = proposta.Dados.Validade?.Date,
        proposta.ValorSubtotal,
        proposta.Dados.ValorDesconto,
        proposta.Dados.ValorFrete,
        proposta.ValorTotal,
        proposta.Dados.Observacao
    });

    private static Task InserirItensAsync(IDbConnection conexao, IDbTransaction transacao, long idCotacao, CotacaoCalculada proposta) =>
        conexao.ExecuteAsync("""
            INSERT INTO cmp_cotacao_item (id_cotacao, id_solicitacao_item, disponivel, quantidade, valor_unitario,
                                          valor_desconto, valor_total, marca_modelo, observacao)
            VALUES (@idCotacao, @IdSolicitacaoItem, @Disponivel, @Quantidade, @ValorUnitario,
                    @ValorDesconto, @ValorTotal, @MarcaModelo, @Observacao)
            """, proposta.Itens.Select(i => new
            {
                idCotacao,
                i.IdSolicitacaoItem,
                i.Disponivel,
                i.Quantidade,
                i.ValorUnitario,
                i.ValorDesconto,
                i.ValorTotal,
                i.MarcaModelo,
                i.Observacao
            }), transacao);
}
