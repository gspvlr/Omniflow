SET search_path TO omniflow;

CREATE TABLE ger_usuario_favorito (
  id_usuario    BIGINT NOT NULL REFERENCES ger_usuario (id),
  id_modulo     BIGINT NOT NULL REFERENCES ger_modulo (id),
  data_criacao  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id_usuario, id_modulo)
);
