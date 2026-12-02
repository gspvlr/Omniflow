using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Painel;
using Omniflow.Application.Interfaces.Painel;

namespace Omniflow.Infrastructure.Data.Painel;

public class PainelRepository(NpgsqlDataSource dataSource) : IPainelRepository
{
    public async Task<IEnumerable<PainelSolicitacaoDto>> ListarSolicitacoesAsync(IEnumerable<long> filiais, DateTime desde)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<PainelSolicitacaoDto>("""
            SELECT s.id, s.numero, s.titulo, s.situacao, s.prioridade,
                   s.id_filial, f.nome AS filial, s.id_departamento, d.nome AS departamento,
                   s.id_solicitante, us.nome AS solicitante, s.id_comprador, uc.nome AS comprador,
                   COALESCE(
                       (SELECT si.id_categoria FROM cmp_ordem_item oi JOIN cmp_solicitacao_item si ON si.id = oi.id_solicitacao_item
                         WHERE oi.id_ordem = o.id ORDER BY oi.valor_total DESC LIMIT 1),
                       (SELECT si.id_categoria FROM cmp_solicitacao_item si WHERE si.id_solicitacao = s.id ORDER BY si.sequencia LIMIT 1)) AS id_categoria,
                   s.data_criacao, s.data_envio, lg.data_assumida, lg.data_propostas, lg.data_envio_aprovacao, lg.data_decisao,
                   s.data_conclusao, lg.data_etapa, lg.reprovacoes,
                   pr.quantidade AS quantidade_propostas, esc.valor_total AS valor_escolhido, pr.maior AS maior_proposta, pr.media AS media_propostas,
                   o.id AS id_ordem, o.numero AS numero_ordem, o.situacao AS situacao_ordem, o.id_fornecedor, COALESCE(fo.nome_fantasia, fo.razao_social) AS fornecedor,
                   o.valor_total AS valor_ordem, o.data_emissao, o.data_recebimento
              FROM cmp_solicitacao s
              JOIN ger_filial f ON f.id = s.id_filial
              JOIN ger_departamento d ON d.id = s.id_departamento
              JOIN ger_usuario us ON us.id = s.id_solicitante
              LEFT JOIN ger_usuario uc ON uc.id = s.id_comprador
              LEFT JOIN cmp_cotacao esc ON esc.id = s.id_cotacao_escolhida
              LEFT JOIN LATERAL (
                   SELECT o.* FROM cmp_ordem o WHERE o.id_solicitacao = s.id
                    ORDER BY (o.situacao = 'X'), o.data_emissao DESC LIMIT 1) o ON TRUE
              LEFT JOIN cmp_fornecedor fo ON fo.id = o.id_fornecedor
              LEFT JOIN LATERAL (
                   SELECT count(*)::int AS quantidade, max(c.valor_total) AS maior, round(avg(c.valor_total), 2) AS media
                     FROM cmp_cotacao c WHERE c.id_solicitacao = s.id) pr ON TRUE
              LEFT JOIN LATERAL (
                   SELECT min(l.data_hora) FILTER (WHERE l.acao = 'ASSUMIDA') AS data_assumida,
                          min(l.data_hora) FILTER (WHERE l.acao = 'PROPOSTAS_ENVIADAS') AS data_propostas,
                          max(l.data_hora) FILTER (WHERE l.acao = 'ENVIO_APROVACAO') AS data_envio_aprovacao,
                          max(l.data_hora) FILTER (WHERE l.acao IN ('APROVACAO', 'REPROVACAO')) AS data_decisao,
                          count(*) FILTER (WHERE l.acao = 'REPROVACAO')::int AS reprovacoes,
                          max(l.data_hora) AS data_etapa
                     FROM ger_log l WHERE l.entidade = 'SOLICITACAO' AND l.id_registro = s.id) lg ON TRUE
             WHERE s.id_filial = ANY(@filiais)
               AND s.situacao <> 'R'
               AND (s.data_criacao >= @desde OR o.data_emissao >= @desde)
             ORDER BY s.data_criacao
            """, new { filiais = filiais.ToArray(), desde });
    }

    public async Task<IEnumerable<PainelItemDto>> ListarItensAsync(IEnumerable<long> filiais, DateTime desde)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<PainelItemDto>("""
            SELECT o.id_solicitacao, si.id_categoria, sum(oi.valor_total) AS valor
              FROM cmp_ordem o
              JOIN cmp_ordem_item oi ON oi.id_ordem = o.id
              JOIN cmp_solicitacao_item si ON si.id = oi.id_solicitacao_item
             WHERE o.id_filial = ANY(@filiais) AND o.situacao <> 'X' AND o.data_emissao >= @desde
             GROUP BY o.id_solicitacao, si.id_categoria
            """, new { filiais = filiais.ToArray(), desde });
    }

    public async Task<IEnumerable<OrcamentoDto>> ListarFiliaisAsync(IEnumerable<long> filiais)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OrcamentoDto>(
            "SELECT id, nome, orcamento_mensal FROM ger_filial WHERE id = ANY(@filiais) ORDER BY nome", new { filiais = filiais.ToArray() });
    }

    public async Task<IEnumerable<OrcamentoDto>> ListarDepartamentosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OrcamentoDto>("SELECT id, nome, orcamento_mensal FROM ger_departamento WHERE ativo ORDER BY nome");
    }
}
