SET search_path TO omniflow;

ALTER TABLE ger_usuario
  ADD COLUMN falhas_login  INT NOT NULL DEFAULT 0,
  ADD COLUMN bloqueado_ate TIMESTAMPTZ,
  ADD COLUMN carimbo       UUID NOT NULL DEFAULT gen_random_uuid();
