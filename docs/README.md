# Documentação técnica do Omniflow

Comece por aqui. Esta pasta explica como o sistema funciona e como mantê-lo, escrita para quem está chegando agora no projeto.

## Por onde começar

Se você nunca mexeu no projeto, leia nesta ordem:

1. [Ambiente local](ambiente.md): como rodar a API, o banco, o e-mail e o front na sua máquina.
2. [Arquitetura](arquitetura.md): as camadas, o caminho de uma requisição e as convenções de código.
3. [Fluxo de compras e estados](estados.md): o que acontece com uma solicitação do começo ao fim.
4. [Testes](testes.md): como rodar e como escrever um teste novo.

Depois, consulte conforme a tarefa:

| Preciso… | Leia |
|---|---|
| Entender ou alterar um cadastro (filiais, departamentos, fornecedores, alçadas, usuários) | [Cadastros](cadastros.md) |
| Criar um cadastro novo do zero | [Como criar um cadastro](como-criar-um-cadastro.md) |
| Saber o que cada tabela guarda | [Modelo de dados](modelo-de-dados.md) |
| Entender quem pode aprovar uma compra | [Regra de alçada](alcada.md) |
| Entender o link enviado ao fornecedor ou o link de senha | [Links mágicos](link-magico.md) |
| Saber como a equipe usa branches, commits e PRs | [Fluxo de trabalho](fluxo-de-trabalho.md) |
| Ver os problemas conhecidos, quem corrige e como | [Backlog de correções](backlog.md) |

## Regras que valem para tudo

O arquivo [`CLAUDE.md`](../CLAUDE.md), na raiz do repositório, tem as regras de tela, de código e de entrega. As mais importantes para o dia a dia:

- **Nenhum comentário no código.** A explicação fica nesta pasta, na descrição do commit ou do PR.
- **Nomes em português**, seguindo o estilo do arquivo vizinho.
- **A tela nunca fala com o banco.** O caminho é sempre: tela → serviço HTTP → endpoint → caso de uso → repositório → banco.
- **Uma regra mora num lugar só.** Se duas telas precisam do mesmo cálculo, ele fica num ponto único e as duas usam.

## Mapa do repositório

```
database/init/        scripts SQL que criam e populam o banco (rodam na primeira subida)
docs/                 esta documentação
src/Omniflow.API             rotas HTTP (Carter), autenticação, tratamento de erros
src/Omniflow.Application     casos de uso (MediatR), validações, regras de negócio
src/Omniflow.Domain          constantes de situação e de módulos
src/Omniflow.Infrastructure  acesso ao banco (Dapper + PostgreSQL) e envio de e-mail
tests/Omniflow.Tests         testes automatizados (xUnit)
web/                  front-end em Angular
```
