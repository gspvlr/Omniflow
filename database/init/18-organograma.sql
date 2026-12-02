SET search_path TO omniflow;

INSERT INTO ger_departamento (id, nome) VALUES
  (7, 'Compras'),
  (8, 'Contabilidade')
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('ger_departamento', 'id'), (SELECT max(id) FROM ger_departamento));

INSERT INTO ger_usuario (id, nome, email, login, senha_hash, trocar_senha, id_gestor, id_departamento, id_filial,
                         cpf, cargo, matricula, celular, e_gestor, data_admissao) VALUES
  (9, 'Juliana Prado', 'juliana.prado@omniflow.local', 'juliana.prado', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 5, 5, 1,
   '43321819643', 'Gerente de recursos humanos', '3000', '41988000009', TRUE, DATE '2015-01-24'),
  (10, 'Rafael Teixeira', 'rafael.teixeira@omniflow.local', 'rafael.teixeira', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 5, 7, 1,
   '33890838634', 'Gerente de compras', '3001', '41988000010', TRUE, DATE '2014-01-03'),
  (11, 'Fernanda Rocha', 'fernanda.rocha@omniflow.local', 'fernanda.rocha', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 5, 6, 2,
   '40265423511', 'Gerente de logística', '3002', '11988000011', TRUE, DATE '2017-08-19'),
  (12, 'Marcos Vieira', 'marcos.vieira@omniflow.local', 'marcos.vieira', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 5, 3, 1,
   '15594078169', 'Gerente administrativo', '3003', '41988000012', TRUE, DATE '2015-02-13'),
  (13, 'Marina Duarte', 'marina.duarte@omniflow.local', 'marina.duarte', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 6, 4, 1,
   '49593103406', 'Subgerente financeira', '3004', '41988000013', TRUE, DATE '2020-02-18'),
  (14, 'Paulo Henrique Moraes', 'paulo.moraes@omniflow.local', 'paulo.moraes', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 6, 8, 1,
   '16475255351', 'Subgerente de contabilidade', '3005', '41988000014', TRUE, DATE '2015-04-28'),
  (15, 'Luana Batista', 'luana.batista@omniflow.local', 'luana.batista', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 6, 4, 1,
   '19283276485', 'Analista de planejamento financeiro', '3006', '41988000015', FALSE, DATE '2024-05-23'),
  (16, 'Thiago Ramos', 'thiago.ramos@omniflow.local', 'thiago.ramos', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 13, 4, 1,
   '35030564160', 'Analista financeiro', '3007', '41988000016', FALSE, DATE '2024-12-18'),
  (17, 'Camila Freitas', 'camila.freitas@omniflow.local', 'camila.freitas', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 13, 4, 1,
   '53767242397', 'Analista financeira', '3008', '41988000017', FALSE, DATE '2017-10-23'),
  (18, 'Vinícius Cardoso', 'vinicius.cardoso@omniflow.local', 'vinicius.cardoso', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 13, 4, 1,
   '49696532830', 'Assistente de contas a pagar', '3009', '41988000018', FALSE, DATE '2025-09-18'),
  (19, 'Beatriz Lopes', 'beatriz.lopes@omniflow.local', 'beatriz.lopes', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 13, 4, 1,
   '01226916600', 'Assistente de contas a receber', '3010', '41988000019', FALSE, DATE '2021-02-25'),
  (20, 'Gustavo Pereira', 'gustavo.pereira@omniflow.local', 'gustavo.pereira', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 14, 8, 1,
   '48018451427', 'Analista contábil', '3011', '41988000020', FALSE, DATE '2023-08-17'),
  (21, 'Larissa Mendes', 'larissa.mendes@omniflow.local', 'larissa.mendes', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 14, 8, 1,
   '04828148965', 'Analista contábil', '3012', '41988000021', FALSE, DATE '2020-03-15'),
  (22, 'Renato Barbosa', 'renato.barbosa@omniflow.local', 'renato.barbosa', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 14, 8, 1,
   '28809570103', 'Assistente fiscal', '3013', '41988000022', FALSE, DATE '2017-03-12'),
  (23, 'Patrícia Gomes', 'patricia.gomes@omniflow.local', 'patricia.gomes', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 9, 5, 1,
   '03911718284', 'Subgerente de departamento pessoal', '3014', '41988000023', TRUE, DATE '2019-05-08'),
  (24, 'Felipe Araújo', 'felipe.araujo@omniflow.local', 'felipe.araujo', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 23, 5, 1,
   '82489638378', 'Analista de departamento pessoal', '3015', '41988000024', FALSE, DATE '2016-11-16'),
  (25, 'Natália Ribeiro', 'natalia.ribeiro@omniflow.local', 'natalia.ribeiro', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 23, 5, 1,
   '57871331531', 'Analista de departamento pessoal', '3016', '41988000025', FALSE, DATE '2025-05-13'),
  (26, 'Daniela Castro', 'daniela.castro@omniflow.local', 'daniela.castro', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 23, 5, 1,
   '39301031094', 'Assistente de RH', '3017', '41988000026', FALSE, DATE '2014-10-18'),
  (27, 'Leonardo Fonseca', 'leonardo.fonseca@omniflow.local', 'leonardo.fonseca', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 23, 5, 1,
   '34738299786', 'Assistente de RH', '3018', '41988000027', FALSE, DATE '2019-02-17'),
  (28, 'Aline Moreira', 'aline.moreira@omniflow.local', 'aline.moreira', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 9, 5, 1,
   '63116566712', 'Analista de treinamento', '3019', '41988000028', FALSE, DATE '2017-08-26'),
  (29, 'Simone Carvalho', 'simone.carvalho@omniflow.local', 'simone.carvalho', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 10, 7, 1,
   '10651333830', 'Subgerente de compras', '3020', '41988000029', TRUE, DATE '2014-11-21'),
  (30, 'Rodrigo Azevedo', 'rodrigo.azevedo@omniflow.local', 'rodrigo.azevedo', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 29, 7, 1,
   '24731781000', 'Comprador', '3021', '41988000030', FALSE, DATE '2021-03-14'),
  (31, 'Jéssica Nogueira', 'jessica.nogueira@omniflow.local', 'jessica.nogueira', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 29, 7, 1,
   '01326773690', 'Compradora', '3022', '41988000031', FALSE, DATE '2024-09-27'),
  (32, 'Matheus Correia', 'matheus.correia@omniflow.local', 'matheus.correia', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 29, 7, 1,
   '06474687274', 'Assistente de compras', '3023', '41988000032', FALSE, DATE '2014-03-13'),
  (33, 'Amanda Pires', 'amanda.pires@omniflow.local', 'amanda.pires', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 29, 7, 2,
   '09805009742', 'Assistente de compras', '3024', '11988000033', FALSE, DATE '2017-05-07'),
  (34, 'Roberto Sales', 'roberto.sales@omniflow.local', 'roberto.sales', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 11, 6, 2,
   '08121913667', 'Supervisor de almoxarifado', '3025', '11988000034', TRUE, DATE '2022-09-06'),
  (35, 'Pedro Antunes', 'pedro.antunes@omniflow.local', 'pedro.antunes', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 34, 6, 2,
   '99091699833', 'Almoxarife', '3026', '11988000035', FALSE, DATE '2015-10-08'),
  (36, 'Karina Lima', 'karina.lima@omniflow.local', 'karina.lima', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 34, 6, 2,
   '53462475134', 'Almoxarife', '3027', '11988000036', FALSE, DATE '2019-05-07'),
  (37, 'Wilson Tavares', 'wilson.tavares@omniflow.local', 'wilson.tavares', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 34, 6, 2,
   '91183842503', 'Auxiliar de logística', '3028', '11988000037', FALSE, DATE '2014-08-20'),
  (38, 'Douglas Matos', 'douglas.matos@omniflow.local', 'douglas.matos', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 34, 6, 2,
   '42784980804', 'Auxiliar de logística', '3029', '11988000038', FALSE, DATE '2015-04-12'),
  (39, 'Cristina Paiva', 'cristina.paiva@omniflow.local', 'cristina.paiva', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 11, 6, 2,
   '24118244918', 'Analista de transportes', '3030', '11988000039', FALSE, DATE '2018-11-04'),
  (40, 'Ricardo Moura', 'ricardo.moura@omniflow.local', 'ricardo.moura', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 12, 3, 1,
   '34874016499', 'Subgerente administrativo', '3031', '41988000040', TRUE, DATE '2017-12-11'),
  (41, 'Bianca Rezende', 'bianca.rezende@omniflow.local', 'bianca.rezende', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 40, 3, 1,
   '24278680198', 'Assistente administrativa', '3032', '41988000041', FALSE, DATE '2014-01-11'),
  (42, 'André Siqueira', 'andre.siqueira@omniflow.local', 'andre.siqueira', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 40, 3, 1,
   '80598262040', 'Assistente administrativo', '3033', '41988000042', FALSE, DATE '2015-12-05'),
  (43, 'Letícia Farias', 'leticia.farias@omniflow.local', 'leticia.farias', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 40, 3, 2,
   '05331586996', 'Assistente administrativa', '3034', '11988000043', FALSE, DATE '2018-06-26'),
  (44, 'Vitória Cunha', 'vitoria.cunha@omniflow.local', 'vitoria.cunha', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 40, 3, 1,
   '22602563412', 'Recepcionista', '3035', '41988000044', FALSE, DATE '2025-03-08'),
  (45, 'José Carlos Prates', 'jose.prates@omniflow.local', 'jose.prates', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 40, 3, 1,
   '60733754333', 'Auxiliar de serviços gerais', '3036', '41988000045', FALSE, DATE '2016-12-04'),
  (46, 'Sabrina Torres', 'sabrina.torres@omniflow.local', 'sabrina.torres', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 12, 3, 1,
   '36541458685', 'Secretária executiva', '3037', '41988000046', FALSE, DATE '2017-01-22'),
  (47, 'Lucas Ferreira', 'lucas.ferreira@omniflow.local', 'lucas.ferreira', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 4, 1, 1,
   '01429401940', 'Analista de sistemas', '3038', '41988000047', FALSE, DATE '2024-09-11'),
  (48, 'Gabriela Monteiro', 'gabriela.monteiro@omniflow.local', 'gabriela.monteiro', 'PBKDF2-SHA256$100000$VLN53KHYSgYwwnO+ItuV6Q==$DBg/rLHa+3XmFJe0awu13ncv2RWNokiyri8oj+16h/U=', FALSE, 4, 1, 1,
   '56981693496', 'Técnica de suporte', '3039', '41988000048', FALSE, DATE '2020-06-24')
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('ger_usuario', 'id'), (SELECT max(id) FROM ger_usuario));

UPDATE ger_usuario SET data_admissao = d.adm
  FROM (VALUES (2, DATE '2021-03-15'), (3, DATE '2019-08-01'), (4, DATE '2017-05-02'), (5, DATE '2012-02-06'),
               (6, DATE '2015-10-19'), (7, DATE '2022-07-11'), (8, DATE '2020-01-20')) AS d (id, adm)
 WHERE ger_usuario.id = d.id AND ger_usuario.data_admissao IS NULL;

INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo)
SELECT u.id, u.id_filial, 1 FROM ger_usuario u WHERE u.id BETWEEN 9 AND 48
ON CONFLICT DO NOTHING;

INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo)
SELECT u.id, u.id_filial, 3 FROM ger_usuario u WHERE u.id BETWEEN 9 AND 48 AND u.e_gestor
ON CONFLICT DO NOTHING;

INSERT INTO cmp_alcada (id_usuario, id_departamento, id_filial, valor_alcada, criado_por) VALUES
  (10, 7, 1, 30000.00, 1),
  (29, 7, 1, 8000.00, 1),
  (14, 8, 1, 6000.00, 1),
  (11, 6, 2, 40000.00, 1),
  (34, 6, 2, 120000.00, 1),
  (5, 7, 1, 100000.00, 1),
  (5, 8, 1, 100000.00, 1);

INSERT INTO ger_modulo (id, descricao, grupo, ordem, icone, url, menu, pasta) VALUES
  (18, 'Organograma', 'Cadastros', 9, 'users', '/organograma', TRUE, 'Acesso')
ON CONFLICT (id) DO NOTHING;

INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo)
SELECT DISTINCT um.id_usuario, um.id_filial, 18 FROM ger_usuario_modulo um
ON CONFLICT DO NOTHING;
