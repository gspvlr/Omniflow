SET search_path TO omniflow;

CREATE TABLE IF NOT EXISTS cmp_categoria (
  id      BIGINT PRIMARY KEY,
  nome    VARCHAR(60) NOT NULL,
  ordem   INT NOT NULL DEFAULT 0,
  ativo   BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO cmp_categoria (id, nome, ordem) VALUES
  (1, 'Informática', 1),
  (2, 'Material de escritório', 2),
  (3, 'Manutenção e ferramentas', 3),
  (4, 'Limpeza e copa', 4),
  (5, 'EPI e segurança', 5),
  (6, 'Mobiliário', 6),
  (7, 'Logística e embalagens', 7),
  (8, 'Serviços', 8)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE cmp_solicitacao_item ADD COLUMN IF NOT EXISTS id_categoria BIGINT REFERENCES cmp_categoria (id);

ALTER TABLE ger_filial ADD COLUMN IF NOT EXISTS orcamento_mensal NUMERIC(15,2);
ALTER TABLE ger_filial DROP CONSTRAINT IF EXISTS ck_ger_filial_orcamento;
ALTER TABLE ger_filial ADD CONSTRAINT ck_ger_filial_orcamento CHECK (orcamento_mensal IS NULL OR orcamento_mensal >= 0);

UPDATE ger_filial SET orcamento_mensal = 60000 WHERE id = 1 AND orcamento_mensal IS NULL;
UPDATE ger_filial SET orcamento_mensal = 35000 WHERE id = 2 AND orcamento_mensal IS NULL;

UPDATE cmp_solicitacao_item i
   SET id_categoria = CASE
     WHEN i.descricao ~* 'notebook|monitor|mouse|teclado|impressora|toner|cabo|hd|ssd|memória|switch|roteador|licen' THEN 1
     WHEN i.descricao ~* 'papel|caneta|grampe|pasta|envelope|caderno|post|clips|etiqueta' THEN 2
     WHEN i.descricao ~* 'parafus|furadeira|chave|lâmpada|tinta|óleo|rolamento|correia|disjuntor|manuten|ferrament' THEN 3
     WHEN i.descricao ~* 'detergente|sabão|papel toalha|higi|café|açúcar|copo|limpeza|álcool' THEN 4
     WHEN i.descricao ~* 'luva|bota|capacete|óculos|protetor|epi|colete|máscara' THEN 5
     WHEN i.descricao ~* 'cadeira|mesa|armário|estante|gaveteiro' THEN 6
     WHEN i.descricao ~* 'palete|pallet|caixa|fita|filme|stretch|embalag' THEN 7
     ELSE 8 END
 WHERE i.id_categoria IS NULL;

INSERT INTO ger_modulo (id, descricao, grupo, ordem, icone, url, menu) VALUES
  (17, 'Painel de compras', 'Compras', 0, 'chart', '/painel', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo)
SELECT um.id_usuario, um.id_filial, 17
  FROM ger_usuario_modulo um
 WHERE um.id_modulo IN (10, 16)
ON CONFLICT DO NOTHING;
