SET search_path TO omniflow;

ALTER TABLE cmp_solicitacao_item
  ADD COLUMN IF NOT EXISTS link   VARCHAR(500),
  ADD COLUMN IF NOT EXISTS imagem TEXT;
