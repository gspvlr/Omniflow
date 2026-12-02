namespace Omniflow.Infrastructure.Data.Base;

internal static class SqlSolicitacao
{
    public const string Colunas = """
        s.id, s.numero, s.titulo, s.situacao, s.prioridade, s.data_necessidade, s.data_criacao, s.data_envio,
        s.id_filial, f.nome AS filial, s.id_departamento, d.nome AS departamento,
        s.id_solicitante, us.nome AS solicitante, s.id_comprador, uc.nome AS comprador,
        (SELECT count(*) FROM cmp_solicitacao_item i WHERE i.id_solicitacao = s.id)::int AS quantidade_itens,
        (SELECT count(*) FROM cmp_cotacao c WHERE c.id_solicitacao = s.id)::int AS quantidade_propostas,
        (SELECT c.valor_total FROM cmp_cotacao c WHERE c.id = s.id_cotacao_escolhida) AS valor_escolhido,
        s.justificativa, s.centro_custo, s.motivo_cancelamento, s.id_cotacao_escolhida, s.motivo_escolha, s.data_conclusao,
        (SELECT max(c.valor_total) FROM cmp_cotacao c WHERE c.id_solicitacao = s.id) AS maior_proposta,
        (SELECT max(l.data_hora) FROM ger_log l WHERE l.entidade = 'SOLICITACAO' AND l.id_registro = s.id) AS data_etapa
        """;

    public const string From = """
          FROM cmp_solicitacao s
          JOIN ger_filial f ON f.id = s.id_filial
          JOIN ger_departamento d ON d.id = s.id_departamento
          JOIN ger_usuario us ON us.id = s.id_solicitante
          LEFT JOIN ger_usuario uc ON uc.id = s.id_comprador
        """;

    public const string Select = $"SELECT {Colunas} {From}";

    public const string Mensagem = "'SC-' || lpad(s.numero::text, 6, '0') || ' · ' || s.titulo";

    public const string Subordinados = """
        WITH RECURSIVE subordinados AS (
            SELECT id, 1 AS profundidade FROM ger_usuario WHERE id_gestor = @idUsuario
            UNION ALL
            SELECT u.id, sb.profundidade + 1
              FROM ger_usuario u
              JOIN subordinados sb ON u.id_gestor = sb.id
             WHERE sb.profundidade < 20
        )
        """;
}
