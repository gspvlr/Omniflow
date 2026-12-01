SET search_path TO omniflow;

CREATE TABLE cmp_mensagem_reacao (
  id_mensagem   BIGINT NOT NULL REFERENCES cmp_solicitacao_mensagem (id) ON DELETE CASCADE,
  id_usuario    BIGINT NOT NULL REFERENCES ger_usuario (id),
  emoji         VARCHAR(16) NOT NULL CHECK (length(emoji) > 0),
  data_criacao  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id_mensagem, id_usuario)
);

CREATE TABLE cmp_mensagem_mencao (
  id_mensagem  BIGINT NOT NULL REFERENCES cmp_solicitacao_mensagem (id) ON DELETE CASCADE,
  id_usuario   BIGINT NOT NULL REFERENCES ger_usuario (id),
  PRIMARY KEY (id_mensagem, id_usuario)
);
CREATE INDEX ix_cmp_mensagem_mencao_usuario ON cmp_mensagem_mencao (id_usuario);