SET search_path TO omniflow;

ALTER TABLE ger_modulo ADD COLUMN IF NOT EXISTS pasta VARCHAR(60);

UPDATE ger_modulo SET pasta = 'Dashboards' WHERE id = 17;
UPDATE ger_modulo SET pasta = 'Acesso' WHERE id IN (10, 14);
