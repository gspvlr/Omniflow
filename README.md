# Omniflow

Sistema de compras (TCC, entrega 11/11/2026): solicitação → cotação → escolha → aprovação por alçada → ordem de compra → fornecedor responde por link mágico.

## Stack

- API: C# .NET 10, Carter (endpoints), MediatR 12.5 (casos de uso), Dapper + Npgsql (SQL)
- Banco: PostgreSQL 17 em Docker; e-mail de desenvolvimento no Mailpit
- Front: Angular 22 (pasta `web/`), sem biblioteca de UI; tema claro padrão e escuro opcional

## Rodar local

Pré-requisitos: .NET SDK 10, Node 22+ e Docker Desktop.

```bash
docker compose up -d
dotnet run --project src/Omniflow.API
```

Em outro terminal, o front:

```bash
cd web
npm install
npm start
```

Abra `http://localhost:4200`. O front chama a API por `/api` (proxy em `web/proxy.conf.json`).

Teste: `GET http://localhost:5094/saude` → `{"api":"ok","banco":"ok","tabelas":18}`.
O banco fica na porta **5440**, para não conflitar com outro PostgreSQL na 5432. O script `database/init/01-schema.sql` roda sozinho na **primeira** subida do banco. Para recriar do zero: `docker compose down -v` e subir de novo.

E-mails (link mágico do fornecedor) não saem de verdade em desenvolvimento: o **Mailpit** captura tudo em `http://localhost:8025`. Para usar um SMTP real, preencha a seção `Email` do `appsettings`.

Documentação das rotas (OpenAPI): `http://localhost:5094/openapi/v1.json`.

## Testes

Com o banco no ar (`docker compose up -d`):

```bash
dotnet test
```

44 testes: regras puras (cálculo de proposta, token, resposta do fornecedor) e integração ponta a ponta contra o banco local. O e-mail é substituído por um falso em memória.

## Fluxo e rotas

| Etapa | Quem | Rotas principais |
|---|---|---|
| Solicitação | solicitante | `POST /solicitacoes`, `PUT /solicitacoes/{id}`, `POST /solicitacoes/{id}/enviar` |
| Cotação | comprador | `GET /cotacoes/fila`, `POST /solicitacoes/{id}/assumir`, `POST /solicitacoes/{id}/cotacoes`, `POST /solicitacoes/{id}/enviar-propostas` |
| Escolha | solicitante | `GET /solicitacoes/{id}/cotacoes`, `GET /solicitacoes/{id}/aprovadores-elegiveis`, `POST /solicitacoes/{id}/escolher` |
| Aprovação | aprovador ou superior | `GET /aprovacoes/pendentes`, `POST /solicitacoes/{id}/aprovar`, `POST /solicitacoes/{id}/reprovar` |
| Ordem de compra | comprador | `POST /solicitacoes/{id}/emitir-oc`, `PUT /ordens/{id}`, `POST /ordens/{id}/enviar` |
| Resposta | fornecedor (sem login) | `GET /publico/oc/{token}`, `POST /publico/oc/{token}/resposta` |
| Fechamento | comprador / solicitante | `POST /ordens/{id}/aceitar-divergencia`, `POST /ordens/{id}/receber` |

## Usuários de teste (carga `02-seed.sql`)

Senha de todos: `Omniflow@2026`. Login em `POST /auth/login` com `{"login":"ana","senha":"..."}`; use o `token` como `Authorization: Bearer`.

| Login | Papel | Filial / alçada |
|---|---|---|
| `admin` | administrador, todos os módulos | todas |
| `ana` | solicitante (TI) | Matriz; gestora: Carla |
| `bruno` | comprador | Matriz e São Paulo |
| `carla` | aprovadora; gestora da Ana | Matriz: TI até R$ 10 mil, Manutenção até R$ 5 mil |
| `diego` | diretor; gestor da Carla e do Bruno | Matriz: até R$ 100 mil; São Paulo: TI até R$ 100 mil |

## Estrutura

```
src/Omniflow.API             Endpoints/<Modulo>/            rotas (Carter)
src/Omniflow.Application     <Modulo>/{Commands,Queries}/   casos de uso (MediatR)
                             Interfaces/<Modulo>/           contratos dos repositórios
src/Omniflow.Domain          Situacoes.cs                   estados do fluxo
src/Omniflow.Infrastructure  Data/<Modulo>/                 repositórios (SQL com Dapper)
database/init                                               DDL do schema omniflow
```

Fluxo de uma chamada: **Endpoint → Query/Command → Handler → Repositório → banco**. A rota `/saude` (módulo `Geral`) é o exemplo completo para copiar.

## Regras do projeto

Ver `CLAUDE.md` (padrão de telas, código e entrega). Desenho do fluxo e decisões: vault `Projetos/Omniflow/Desenho.md`.
