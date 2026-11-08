SET search_path TO omniflow;

CREATE TABLE ger_usuario_preferencia (
  id_usuario      BIGINT NOT NULL REFERENCES ger_usuario (id),
  chave           VARCHAR(100) NOT NULL,
  valor           TEXT NOT NULL,
  data_alteracao  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id_usuario, chave)
);

ALTER TABLE ger_usuario ADD COLUMN foto TEXT;

ALTER TABLE ger_filial
  ADD COLUMN inscricao_estadual  VARCHAR(20),
  ADD COLUMN telefone            VARCHAR(11),
  ADD COLUMN cep                 CHAR(8),
  ADD COLUMN logradouro          VARCHAR(150),
  ADD COLUMN numero              VARCHAR(10),
  ADD COLUMN complemento         VARCHAR(60),
  ADD COLUMN bairro              VARCHAR(80),
  ADD COLUMN cidade              VARCHAR(80),
  ADD COLUMN uf                  CHAR(2),
  ADD COLUMN instrucoes_entrega  VARCHAR(250);

ALTER TABLE ger_departamento
  ADD COLUMN sigla             VARCHAR(10),
  ADD COLUMN centro_custo      VARCHAR(30),
  ADD COLUMN id_responsavel    BIGINT REFERENCES ger_usuario (id),
  ADD COLUMN orcamento_mensal  NUMERIC(15,2),
  ADD CONSTRAINT ck_ger_departamento_orcamento CHECK (orcamento_mensal IS NULL OR orcamento_mensal >= 0);

ALTER TABLE cmp_fornecedor
  ADD COLUMN inscricao_estadual  VARCHAR(20),
  ADD COLUMN cep                 CHAR(8),
  ADD COLUMN logradouro          VARCHAR(150),
  ADD COLUMN numero              VARCHAR(10),
  ADD COLUMN complemento         VARCHAR(60),
  ADD COLUMN bairro              VARCHAR(80),
  ADD COLUMN cidade              VARCHAR(80),
  ADD COLUMN uf                  CHAR(2),
  ADD COLUMN categoria           VARCHAR(60),
  ADD COLUMN condicao_pagamento  VARCHAR(60),
  ADD COLUMN prazo_entrega_dias  SMALLINT,
  ADD COLUMN observacoes         VARCHAR(500),
  ADD CONSTRAINT ck_cmp_fornecedor_prazo CHECK (prazo_entrega_dias IS NULL OR prazo_entrega_dias BETWEEN 0 AND 365);

UPDATE ger_filial f
   SET inscricao_estadual = v.ie, telefone = v.telefone, cep = v.cep, logradouro = v.logradouro, numero = v.numero,
       complemento = v.complemento, bairro = v.bairro, cidade = v.cidade, uf = v.uf, instrucoes_entrega = v.instrucoes,
       endereco = v.endereco
  FROM (VALUES
    (1, '9071234561', '4130901000', '81270010', 'Rua Eduardo Sprada', '4500', 'Barracão 2', 'Cidade Industrial', 'Curitiba', 'PR',
     'Recebimento de segunda a sexta, das 8h às 17h, pela portaria 2. Cargas acima de 500 kg só com agendamento pelo almoxarifado.',
     'Rua Eduardo Sprada, 4500 - Barracão 2 - Cidade Industrial - Curitiba/PR - CEP 81270-010'),
    (2, '110042490114', '1131452000', '01310200', 'Avenida Paulista', '2000', '8º andar', 'Bela Vista', 'São Paulo', 'SP',
     'Entregas pela doca da Rua São Carlos do Pinhal, das 9h às 16h. Apresentar a ordem de compra na recepção do prédio.',
     'Avenida Paulista, 2000 - 8º andar - Bela Vista - São Paulo/SP - CEP 01310-200')
  ) AS v (id, ie, telefone, cep, logradouro, numero, complemento, bairro, cidade, uf, instrucoes, endereco)
 WHERE f.id = v.id;

UPDATE ger_departamento d
   SET sigla = v.sigla, centro_custo = v.centro_custo, id_responsavel = v.id_responsavel, orcamento_mensal = v.orcamento
  FROM (VALUES
    (1, 'TI',  'TI-001',  4, 25000.00),
    (2, 'MAN', 'MAN-003', 5, 18000.00),
    (3, 'ADM', 'ADM-001', 5, 12000.00),
    (4, 'FIN', 'FIN-002', 6, 8000.00),
    (5, 'RH',  'RH-010',  7, 6000.00),
    (6, 'LOG', 'LOG-004', 8, 15000.00)
  ) AS v (id, sigla, centro_custo, id_responsavel, orcamento)
 WHERE d.id = v.id;

UPDATE cmp_fornecedor f
   SET inscricao_estadual = v.ie, cep = v.cep, logradouro = v.logradouro, numero = v.numero, complemento = v.complemento,
       bairro = v.bairro, cidade = v.cidade, uf = v.uf, categoria = v.categoria, condicao_pagamento = v.condicao,
       prazo_entrega_dias = v.prazo, observacoes = v.observacoes
  FROM (VALUES
    (1, '9045678123', '80010010', 'Rua Marechal Deodoro', '630', 'Conjunto 1204', 'Centro', 'Curitiba', 'PR',
     'Informática', '30 dias', 7, 'Instalação e configuração inclusas em notebooks e desktops.'),
    (2, '114567890112', '04730000', 'Rua Doutor Rubens Gomes Bueno', '691', NULL, 'Várzea de Baixo', 'São Paulo', 'SP',
     'Equipamentos', '28/56 dias', 15, 'Frete CIF para pedidos acima de R$ 5.000,00.'),
    (3, '9087654321', '81690300', 'Rodovia BR-116', '15480', 'Galpão 3', 'Fanny', 'Curitiba', 'PR',
     'Suprimentos industriais', '30/60 dias', 10, NULL),
    (4, '9023456789', '80230010', 'Avenida Sete de Setembro', '3165', 'Loja 2', 'Rebouças', 'Curitiba', 'PR',
     'Informática', '30/60 dias', 5, 'Assistência técnica autorizada, com garantia no local por 12 meses.'),
    (5, '9034567812', '80220031', 'Rua Desembargador Westphalen', '2880', NULL, 'Rebouças', 'Curitiba', 'PR',
     'Móveis e ergonomia', '30 dias', 10, 'Montagem no local inclusa.'),
    (6, '9012345678', '80060000', 'Rua XV de Novembro', '1250', NULL, 'Centro', 'Curitiba', 'PR',
     'Papelaria e escritório', '28 dias', 3, NULL),
    (7, '9056781234', '80730000', 'Rua Padre Anchieta', '2050', 'Sala 3', 'Bigorrilho', 'Curitiba', 'PR',
     'Manutenção predial', '15 dias', 2, 'Atendimento emergencial 24 h com acréscimo de 30%.'),
    (8, '116789012113', '05275000', 'Rodovia Anhanguera', 'km 18', 'Galpão 12', 'Jardim Jaraguá', 'São Paulo', 'SP',
     'Transporte e logística', '30 dias', 2, 'Coleta em Curitiba às terças e quintas.')
  ) AS v (id, ie, cep, logradouro, numero, complemento, bairro, cidade, uf, categoria, condicao, prazo, observacoes)
 WHERE f.id = v.id;
