SET search_path TO omniflow;

ALTER TABLE cmp_solicitacao_mensagem
  ADD COLUMN IF NOT EXISTS anexo_nome    VARCHAR(200),
  ADD COLUMN IF NOT EXISTS anexo_tipo    VARCHAR(100),
  ADD COLUMN IF NOT EXISTS anexo_tamanho INT,
  ADD COLUMN IF NOT EXISTS anexo         BYTEA;

ALTER TABLE cmp_solicitacao_mensagem DROP CONSTRAINT IF EXISTS cmp_solicitacao_mensagem_texto_check;
ALTER TABLE cmp_solicitacao_mensagem DROP CONSTRAINT IF EXISTS cmp_solicitacao_mensagem_conteudo_check;
ALTER TABLE cmp_solicitacao_mensagem
  ADD CONSTRAINT cmp_solicitacao_mensagem_conteudo_check CHECK (length(btrim(texto)) > 0 OR anexo IS NOT NULL);
