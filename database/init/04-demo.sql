SET search_path TO omniflow;

INSERT INTO ger_departamento (id, nome) VALUES
  (4, 'Financeiro'),
  (5, 'Recursos Humanos'),
  (6, 'Logística');

INSERT INTO cmp_fornecedor (id, razao_social, nome_fantasia, documento, email, telefone, contato) VALUES
  (4, 'Delta Informática Ltda', 'Delta Info', '55666777000181', 'vendas@deltainfo.local', '4130304000', 'Patrícia'),
  (5, 'Épsilon Móveis Corporativos Ltda', 'Épsilon Móveis', '66777888000181', 'comercial@epsilonmoveis.local', '4132325000', 'Fernando'),
  (6, 'Zeta Papelaria e Escritório Ltda', 'Zeta Papelaria', '77888999000181', 'pedidos@zetapapelaria.local', '41987654321', 'Luana'),
  (7, 'Eta Manutenção Predial Ltda', 'Eta Predial', '88999000000198', 'orcamentos@etapredial.local', '4133337000', 'Rogério'),
  (8, 'Teta Transportes e Logística Ltda', 'Teta Log', '99000111000165', 'cotacao@tetalog.local', '1145458000', 'Simone');

INSERT INTO ger_usuario (id, nome, email, login, senha_hash, trocar_senha, id_gestor, id_departamento, id_filial,
                         cpf, cargo, matricula, celular, e_gestor) VALUES
  (6, 'Eduardo Nunes', 'eduardo@omniflow.local', 'eduardo', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 5, 4, 1,
   '12345678909', 'Gerente financeiro', '1021', '41999990006', TRUE),
  (7, 'Helena Costa', 'helena@omniflow.local', 'helena', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 6, 5, 1,
   '98765432100', 'Analista de RH', '1055', '41999990007', FALSE),
  (8, 'Igor Almeida', 'igor@omniflow.local', 'igor', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 5, 6, 2,
   '24681357928', 'Analista de logística', '2010', '11999990008', FALSE);

INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo) VALUES
  (6, 1, 1), (6, 1, 3),
  (7, 1, 1),
  (8, 2, 1);

INSERT INTO cmp_alcada (id_usuario, id_departamento, id_filial, valor_alcada, criado_por) VALUES
  (6, 4, 1, 20000.00, 1),
  (6, 5, 1, 20000.00, 1),
  (6, 6, 1, 20000.00, 1),
  (5, 4, 1, 100000.00, 1),
  (5, 5, 1, 100000.00, 1),
  (5, 6, 1, 100000.00, 1),
  (5, 6, 2, 100000.00, 1);

INSERT INTO cmp_solicitacao (titulo, justificativa, id_solicitante, id_departamento, id_filial, centro_custo, prioridade,
                             data_necessidade, id_comprador, motivo_escolha, situacao, data_criacao, data_envio, data_conclusao) VALUES
  ('Cadeiras ergonômicas para o RH', 'Adequação dos postos de trabalho à NR-17', 7, 5, 1, 'RH-010', 'NORMAL',
   '2026-10-20', 3, NULL, 'O', '2026-10-01 09:12-03', '2026-10-01 09:20-03', '2026-10-16 15:40-03'),
  ('Impressora multifuncional do Financeiro', 'A impressora atual não digitaliza em lote', 6, 4, 1, 'FIN-002', 'ALTA',
   '2026-10-25', 3, NULL, 'A', '2026-10-08 10:05-03', '2026-10-08 10:07-03', NULL);

INSERT INTO cmp_solicitacao_item (id_solicitacao, sequencia, descricao, especificacao, quantidade, unidade)
SELECT s.id, i.sequencia, i.descricao, i.especificacao, i.quantidade, 'UN'
  FROM cmp_solicitacao s
  JOIN (VALUES
    ('Cadeiras ergonômicas para o RH', 1, 'Cadeira ergonômica com apoio de braço', 'Regulagem de altura e lombar', 6),
    ('Impressora multifuncional do Financeiro', 1, 'Impressora multifuncional laser', 'Duplex, ADF de 50 folhas, rede', 1)
  ) AS i (titulo, sequencia, descricao, especificacao, quantidade) ON i.titulo = s.titulo;

INSERT INTO cmp_cotacao (id_solicitacao, id_fornecedor, condicao_pagamento, forma_pagamento, prazo_entrega_dias, validade,
                         valor_subtotal, valor_desconto, valor_frete, valor_total, criado_por, data_criacao)
SELECT s.id, c.id_fornecedor, c.condicao, 'Boleto', c.prazo, c.validade, c.total, 0, 0, c.total, 3, c.data
  FROM cmp_solicitacao s
  JOIN (VALUES
    ('Cadeiras ergonômicas para o RH', 5, '30 dias', 10, DATE '2026-10-31', 8700.00, TIMESTAMPTZ '2026-10-03 11:00-03'),
    ('Cadeiras ergonômicas para o RH', 6, '28 dias', 15, DATE '2026-10-31', 10140.00, TIMESTAMPTZ '2026-10-03 14:30-03'),
    ('Impressora multifuncional do Financeiro', 4, '30/60 dias', 5, DATE '2026-11-10', 4200.00, TIMESTAMPTZ '2026-10-09 16:20-03')
  ) AS c (titulo, id_fornecedor, condicao, prazo, validade, total, data) ON c.titulo = s.titulo;

INSERT INTO cmp_cotacao_item (id_cotacao, id_solicitacao_item, disponivel, quantidade, valor_unitario, valor_desconto, valor_total, marca_modelo)
SELECT c.id, si.id, TRUE, si.quantidade, c.valor_total / si.quantidade, 0, c.valor_total,
       CASE c.id_fornecedor WHEN 5 THEN 'Épsilon Flex Pro' WHEN 6 THEN 'Zeta Conforto' ELSE 'Delta LaserJet M428' END
  FROM cmp_cotacao c
  JOIN cmp_solicitacao s ON s.id = c.id_solicitacao
  JOIN cmp_solicitacao_item si ON si.id_solicitacao = s.id
 WHERE s.titulo IN ('Cadeiras ergonômicas para o RH', 'Impressora multifuncional do Financeiro');

UPDATE cmp_solicitacao s
   SET id_cotacao_escolhida = c.id
  FROM cmp_cotacao c
 WHERE c.id_solicitacao = s.id
   AND ((s.titulo = 'Cadeiras ergonômicas para o RH' AND c.id_fornecedor = 5)
     OR (s.titulo = 'Impressora multifuncional do Financeiro' AND c.id_fornecedor = 4));

INSERT INTO cmp_aprovacao (id_solicitacao, id_cotacao, nivel, id_aprovador, id_decidido_por, valor, valor_alcada_snapshot,
                           situacao, data_envio, data_decisao)
SELECT s.id, s.id_cotacao_escolhida, 1, a.id_aprovador, a.id_aprovador, c.valor_total, a.alcada, 'A', a.envio, a.decisao
  FROM cmp_solicitacao s
  JOIN cmp_cotacao c ON c.id = s.id_cotacao_escolhida
  JOIN (VALUES
    ('Cadeiras ergonômicas para o RH', 6, 20000.00, TIMESTAMPTZ '2026-10-04 09:00-03', TIMESTAMPTZ '2026-10-04 13:15-03'),
    ('Impressora multifuncional do Financeiro', 5, 100000.00, TIMESTAMPTZ '2026-10-10 08:30-03', TIMESTAMPTZ '2026-10-10 10:00-03')
  ) AS a (titulo, id_aprovador, alcada, envio, decisao) ON a.titulo = s.titulo;

INSERT INTO cmp_ordem (id_solicitacao, id_cotacao, id_fornecedor, id_filial, id_departamento, id_comprador,
                       email_fornecedor, contato_fornecedor, condicao_pagamento, forma_pagamento,
                       valor_subtotal, valor_desconto, valor_frete, valor_total, valor_aprovado, previsao_entrega,
                       situacao, resposta_fornecedor, motivo_cancelamento,
                       data_emissao, data_envio_fornecedor, data_resposta, data_recebimento, recebido_por)
SELECT s.id, c.id, c.id_fornecedor, s.id_filial, s.id_departamento, 3,
       fo.email, fo.contato, c.condicao_pagamento, c.forma_pagamento,
       c.valor_subtotal, 0, 0, c.valor_total, c.valor_total, o.previsao,
       o.situacao, o.resposta, o.motivo,
       o.emissao, o.envio, o.resposta_em, o.recebimento, o.recebido_por
  FROM cmp_solicitacao s
  JOIN cmp_cotacao c ON c.id = s.id_cotacao_escolhida
  JOIN cmp_fornecedor fo ON fo.id = c.id_fornecedor
  JOIN (VALUES
    ('Cadeiras ergonômicas para o RH', DATE '2026-10-15', 'R', NULL, NULL,
     TIMESTAMPTZ '2026-10-05 10:00-03', TIMESTAMPTZ '2026-10-05 10:05-03', TIMESTAMPTZ '2026-10-05 17:20-03',
     TIMESTAMPTZ '2026-10-16 15:40-03', 3::BIGINT),
    ('Impressora multifuncional do Financeiro', DATE '2026-10-20', 'X', 'Modelo fora de linha; sem previsão de reposição.',
     'Fornecedor recusou: modelo fora de linha. Nova cotação com outro modelo.',
     TIMESTAMPTZ '2026-10-13 09:00-03', TIMESTAMPTZ '2026-10-13 09:10-03', TIMESTAMPTZ '2026-10-14 11:45-03',
     NULL, NULL)
  ) AS o (titulo, previsao, situacao, resposta, motivo, emissao, envio, resposta_em, recebimento, recebido_por) ON o.titulo = s.titulo;

INSERT INTO cmp_ordem_item (id_ordem, id_solicitacao_item, sequencia, descricao, quantidade, unidade, valor_unitario,
                            valor_desconto, valor_total, marca_modelo, quantidade_confirmada, prazo_entrega)
SELECT o.id, si.id, si.sequencia, si.descricao, ci.quantidade, si.unidade, ci.valor_unitario, 0, ci.valor_total,
       ci.marca_modelo, CASE o.situacao WHEN 'R' THEN ci.quantidade END, CASE o.situacao WHEN 'R' THEN o.previsao_entrega END
  FROM cmp_ordem o
  JOIN cmp_cotacao_item ci ON ci.id_cotacao = o.id_cotacao
  JOIN cmp_solicitacao_item si ON si.id = ci.id_solicitacao_item
  JOIN cmp_solicitacao s ON s.id = o.id_solicitacao
 WHERE s.titulo IN ('Cadeiras ergonômicas para o RH', 'Impressora multifuncional do Financeiro');

INSERT INTO cmp_ordem_link (id_ordem, token_hash, email_destino, expira_em, revogado, criado_por, data_criacao,
                            primeiro_acesso, ultimo_acesso, data_resposta, ip_resposta)
SELECT o.id, encode(sha256(convert_to('demo-' || o.id || '-' || o.numero, 'UTF8')), 'hex'), o.email_fornecedor,
       o.data_envio_fornecedor + interval '7 days', o.situacao = 'X', 3, o.data_envio_fornecedor,
       o.data_resposta - interval '20 minutes', o.data_resposta, o.data_resposta, '187.45.10.20'
  FROM cmp_ordem o
  JOIN cmp_solicitacao s ON s.id = o.id_solicitacao
 WHERE s.titulo IN ('Cadeiras ergonômicas para o RH', 'Impressora multifuncional do Financeiro');

SELECT setval(pg_get_serial_sequence('ger_departamento', 'id'), (SELECT max(id) FROM ger_departamento));
SELECT setval(pg_get_serial_sequence('ger_usuario', 'id'), (SELECT max(id) FROM ger_usuario));
SELECT setval(pg_get_serial_sequence('cmp_fornecedor', 'id'), (SELECT max(id) FROM cmp_fornecedor));
