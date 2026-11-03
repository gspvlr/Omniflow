SET search_path TO omniflow;

INSERT INTO ger_filial (id, nome, razao_social, cnpj, email_nf, endereco) VALUES
  (1, 'Matriz Curitiba', 'Omniflow Equipamentos Ltda', '11222333000181', 'nf.matriz@omniflow.local', 'Rua das Indústrias, 100 - Curitiba/PR'),
  (2, 'Filial São Paulo', 'Omniflow Equipamentos Ltda', '11222333000262', 'nf.sp@omniflow.local', 'Av. Paulista, 2000 - São Paulo/SP');

INSERT INTO ger_departamento (id, nome) VALUES
  (1, 'Tecnologia da Informação'),
  (2, 'Manutenção'),
  (3, 'Administrativo');

INSERT INTO ger_usuario (id, nome, email, login, senha_hash, trocar_senha, id_gestor, id_departamento, id_filial) VALUES
  (1, 'Administrador',  'admin@omniflow.local', 'admin', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, NULL, 3, 1),
  (5, 'Diego Martins',  'diego@omniflow.local', 'diego', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, NULL, 3, 1),
  (4, 'Carla Souza',    'carla@omniflow.local', 'carla', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 5,    1, 1),
  (3, 'Bruno Lima',     'bruno@omniflow.local', 'bruno', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 5,    3, 1),
  (2, 'Ana Ribeiro',    'ana@omniflow.local',   'ana',   'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 4,    1, 1);

INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo)
SELECT 1, f.id, m.id FROM ger_filial f CROSS JOIN ger_modulo m;

INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo) VALUES
  (2, 1, 1),
  (3, 1, 1), (3, 1, 2), (3, 1, 4), (3, 2, 1), (3, 2, 2), (3, 2, 4),
  (4, 1, 1), (4, 1, 3),
  (5, 1, 1), (5, 1, 3), (5, 2, 1), (5, 2, 3);

INSERT INTO cmp_alcada (id_usuario, id_departamento, id_filial, valor_alcada, criado_por) VALUES
  (4, 1, 1, 10000.00, 1),
  (4, 2, 1, 5000.00, 1),
  (5, 1, 1, 100000.00, 1),
  (5, 2, 1, 100000.00, 1),
  (5, 3, 1, 100000.00, 1),
  (5, 1, 2, 100000.00, 1);

INSERT INTO cmp_fornecedor (razao_social, nome_fantasia, documento, email, telefone, contato) VALUES
  ('Alfa Tecnologia Comércio Ltda', 'Alfa Tech', '22333444000110', 'vendas@alfatech.local', '41 3333-1000', 'Marcos'),
  ('Beta Distribuidora de Equipamentos S.A.', 'Beta Equip', '33444555000120', 'comercial@betaequip.local', '11 4000-2000', 'Juliana'),
  ('Gama Suprimentos Industriais Ltda', 'Gama Suprimentos', '44555666000130', 'orcamento@gama.local', '41 3555-3000', 'Rafael');

SELECT setval(pg_get_serial_sequence('ger_filial', 'id'), (SELECT max(id) FROM ger_filial));
SELECT setval(pg_get_serial_sequence('ger_departamento', 'id'), (SELECT max(id) FROM ger_departamento));
SELECT setval(pg_get_serial_sequence('ger_usuario', 'id'), (SELECT max(id) FROM ger_usuario));
