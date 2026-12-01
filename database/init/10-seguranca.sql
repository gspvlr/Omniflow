SET search_path TO omniflow;

ALTER TABLE ger_usuario ADD COLUMN IF NOT EXISTS carimbo UUID NOT NULL DEFAULT gen_random_uuid();

CREATE TABLE IF NOT EXISTS ger_login_falha (
  id_usuario     BIGINT NOT NULL REFERENCES ger_usuario (id) ON DELETE CASCADE,
  ip             VARCHAR(45) NOT NULL,
  falhas         INT NOT NULL DEFAULT 0,
  bloqueado_ate  TIMESTAMPTZ,
  PRIMARY KEY (id_usuario, ip)
);
