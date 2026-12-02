SET search_path TO omniflow;

ALTER TABLE ger_modulo ADD COLUMN IF NOT EXISTS menu BOOLEAN NOT NULL DEFAULT TRUE;

INSERT INTO ger_modulo (id, descricao, grupo, ordem, icone, url, menu) VALUES
  (16, 'Visão geral', 'Compras', 90, 'shield', '', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS ger_funcao (
  id          BIGINT PRIMARY KEY,
  id_modulo   BIGINT NOT NULL REFERENCES ger_modulo (id),
  descricao   VARCHAR(100) NOT NULL,
  detalhe     VARCHAR(250),
  ordem       INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ger_usuario_funcao (
  id_usuario  BIGINT NOT NULL REFERENCES ger_usuario (id),
  id_funcao   BIGINT NOT NULL REFERENCES ger_funcao (id),
  PRIMARY KEY (id_usuario, id_funcao)
);

INSERT INTO ger_funcao (id, id_modulo, descricao, detalhe, ordem) VALUES
  (1, 2, 'Devolver à fila', 'Devolver uma solicitação em cotação para a fila de compras', 1),
  (2, 2, 'Redistribuir cotações', 'Passar solicitações da fila ou em cotação para outro comprador', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo)
SELECT 1, f.id, 16 FROM ger_filial f
ON CONFLICT DO NOTHING;

INSERT INTO ger_usuario_funcao (id_usuario, id_funcao)
SELECT u.id, fn.id
  FROM ger_usuario u
  CROSS JOIN ger_funcao fn
 WHERE u.id = 1
    OR EXISTS (SELECT 1 FROM ger_usuario_modulo um WHERE um.id_usuario = u.id AND um.id_modulo = fn.id_modulo)
ON CONFLICT DO NOTHING;
