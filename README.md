# Omniflow

Sistema de compras (TCC, entrega 11/11/2026): solicitação → cotação → escolha → aprovação por alçada → ordem de compra → fornecedor responde por link mágico.

## Stack

- API: C# .NET 10, Carter (endpoints), MediatR 12.5 (casos de uso), Dapper + Npgsql (SQL)
- Banco: PostgreSQL 17 em Docker
- Front: Angular (próxima etapa)

## Rodar local

Pré-requisitos: .NET SDK 10 e Docker Desktop.

```bash
docker compose up -d
dotnet run --project src/Omniflow.API
```

Teste: `GET http://localhost:5094/saude` → `{"api":"ok","banco":"ok","tabelas":18}`.
O banco fica na porta **5440**, para não conflitar com outro PostgreSQL na 5432. O script `database/init/01-schema.sql` roda sozinho na **primeira** subida do banco. Para recriar do zero: `docker compose down -v` e subir de novo.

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
