# Ambiente local

Como deixar o Omniflow rodando na sua máquina.

## O que instalar

| Programa | Versão | Para quê |
|---|---|---|
| .NET SDK | 10 | compilar e rodar a API e os testes |
| Node.js | 22 ou mais novo | rodar o front em Angular |
| Docker Desktop | qualquer recente | subir o PostgreSQL e o Mailpit |
| Git | qualquer recente | baixar e versionar o código |

Para conferir as versões instaladas:

```bash
dotnet --version
```

```bash
node --version
```

```bash
docker --version
```

## Banco já criado: aplicar scripts novos

Os scripts de `database/init` só rodam quando o banco é criado. Se você já tinha o banco e entrou um script novo (ex.: `10-seguranca.sql`, que o login usa), aplique-o uma vez, sem perder dados:

```bash
docker exec -i omniflow-db psql -U omniflow -d omniflow -v ON_ERROR_STOP=1 < database/init/10-seguranca.sql
```

Os scripts novos são idempotentes (podem rodar de novo sem erro). Para recriar tudo do zero: `docker compose down -v` e `docker compose up -d`.

## Subir tudo pela primeira vez

Para subir também a API e o front em contêiner (`docker compose --profile app up -d`), copie `.env.example` para `.env` e troque `JWT_KEY` por uma chave aleatória de 32 bytes ou mais (ex.: `openssl rand -base64 48`). A API em contêiner roda como Production: sem a chave ela não sobe. O `.env` fica fora do git. Banco, e-mail e API só aceitam conexão desta máquina (`127.0.0.1`); só o front (8080) fica aberto na rede.

1. Na raiz do repositório, suba o banco e o e-mail:

   ```bash
   docker compose up -d
   ```

   Isso cria dois contêineres, descritos em `docker-compose.yml`:

   | Contêiner | Endereço na sua máquina | O que é |
   |---|---|---|
   | `omniflow-db` | `localhost:5440` | PostgreSQL 17. Usuário `omniflow`, banco `omniflow`. |
   | `omniflow-mail` | `localhost:8025` (tela) e `localhost:1025` (SMTP) | Mailpit: captura todos os e-mails que a API envia, sem mandar nada para fora. |

   O banco usa a porta **5440**, e não a padrão 5432, para não brigar com outro PostgreSQL que você tenha instalado.

2. Rode a API:

   ```bash
   dotnet run --project src/Omniflow.API
   ```

   Ela sobe em `http://localhost:5094`. Para conferir se está tudo certo, abra `http://localhost:5094/saude`. A resposta deve ser parecida com `{"api":"ok","banco":"ok","tabelas":18}`.

3. Em outro terminal, rode o front:

   ```bash
   cd web
   npm install
   npm start
   ```

   Abra `http://localhost:4200`. O front chama a API pelo caminho `/api`, e o arquivo `web/proxy.conf.json` redireciona essas chamadas para `http://localhost:5094`.

## Usuários de teste

Todos usam a senha `Omniflow@2026`.

| Login | Papel | O que pode fazer |
|---|---|---|
| `admin` | administrador | todos os módulos, em todas as filiais |
| `ana` | solicitante (TI, Matriz) | criar e acompanhar solicitações |
| `bruno` | comprador (Matriz e São Paulo) | cotar, emitir e enviar ordens de compra |
| `carla` | aprovadora, gestora da Ana | aprovar até R$ 10 mil em TI e R$ 5 mil em Manutenção, na Matriz |
| `diego` | diretor, gestor da Carla e do Bruno | aprovar até R$ 100 mil |
| `eduardo`, `helena`, `igor` | usuários da demonstração | vêm do script `04-demo.sql` |

## Onde ficam as configurações

| Arquivo | O que tem | Vai para o Git? |
|---|---|---|
| `src/Omniflow.API/appsettings.json` | valores padrão: e-mail (Mailpit), URL do front, validade do link do fornecedor | sim |
| `src/Omniflow.API/appsettings.Development.json` | string de conexão do banco local e chave do JWT de desenvolvimento | sim (são valores só de desenvolvimento) |

Seções importantes do `appsettings.json`:

- `ConnectionStrings:Omniflow`: endereço do banco.
- `Jwt:Key`: chave que assina o token de login. Em produção precisa ser um segredo forte e fora do Git.
- `Email`: servidor SMTP. Em desenvolvimento aponta para o Mailpit (`localhost:1025`).
- `App:UrlFront`: endereço do front, usado para montar o link de definição de senha.
- `Fornecedor:UrlPortal` e `Fornecedor:ValidadeLinkDias`: endereço e validade, em dias, do link enviado ao fornecedor.
- `Limites:LoginPorMinuto`: tentativas de login por minuto por IP (padrão 10).

## O banco e os scripts de `database/init`

Os arquivos de `database/init` rodam **sozinhos e em ordem alfabética, só na primeira vez** que o contêiner do banco é criado:

| Script | O que faz |
|---|---|
| `01-schema.sql` | cria o schema `omniflow`, todas as tabelas e os módulos do menu |
| `02-seed.sql` | dados mínimos que os testes automatizados esperam (filiais, departamentos, usuários, alçadas, fornecedores) |
| `03-usuarios.sql` | campos extras de usuário e a tabela de tokens de senha |
| `04-demo.sql` | dados bonitos para a apresentação (mais cadastros e histórico de compras encerrado) |

Como os scripts só rodam na criação, **mudar um `.sql` não altera um banco que já existe**. Para aplicar a mudança, apague o banco e crie de novo:

```bash
docker compose down -v
```

```bash
docker compose up -d
```

O `-v` apaga o volume com os dados. Tudo o que você criou à mão no banco local se perde, e o banco volta ao estado dos scripts.

## E-mails em desenvolvimento

Nenhum e-mail sai de verdade. Abra `http://localhost:8025` para ver o que a API "enviou": convites de usuário, links de senha e links de ordem de compra para fornecedores.

Para usar um SMTP real, preencha a seção `Email` do `appsettings`.

## Documentação das rotas

Com a API rodando em modo de desenvolvimento, a lista de todas as rotas fica em `http://localhost:5094/openapi/v1.json`.

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| `/saude` responde erro de banco | contêiner do banco parado | `docker compose up -d` e conferir com `docker compose ps` |
| Mudei um `.sql` e nada mudou | os scripts só rodam na criação do banco | `docker compose down -v` e depois `docker compose up -d` |
| Login responde 429 | passou do limite de tentativas por minuto | esperar um minuto |
| Rota responde 403 | o usuário não tem o módulo daquela tela | conferir as permissões em Cadastros → Usuários, com o `admin` |
| Testes falham com erro de conexão | banco fora do ar | `docker compose up -d` antes de `dotnet test` |
| Porta 5440 ocupada | outro contêiner ou serviço usando a porta | parar o outro serviço ou trocar a porta no `docker-compose.yml` e na string de conexão |
