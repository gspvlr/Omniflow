# Arquitetura

Como o código está organizado e o caminho que uma requisição percorre.

## Visão geral

```mermaid
flowchart LR
    Tela["Tela Angular<br/>web/src/app/paginas"] --> Servico["Serviço HTTP<br/>*.service.ts"]
    Servico -->|"/api/..."| Endpoint["Endpoint<br/>Omniflow.API/Endpoints"]
    Endpoint -->|"sender.Send(...)"| Handler["Caso de uso<br/>Omniflow.Application"]
    Handler --> Repo["Repositório<br/>Omniflow.Infrastructure/Data"]
    Repo -->|"SQL com Dapper"| Banco[("PostgreSQL<br/>schema omniflow")]
```

Cada funcionalidade é uma **fatia vertical**: o mesmo nome de módulo aparece em todas as camadas. Por exemplo, a fatia de Usuários tem:

| Camada | Arquivo |
|---|---|
| Tela | `web/src/app/paginas/usuarios/usuarios.ts` (+ `.html`, `.css`, `.service.ts`) |
| Rotas | `src/Omniflow.API/Endpoints/Usuarios/UsuariosEndpoints.cs` |
| Casos de uso | `src/Omniflow.Application/Usuarios/UsuarioCommands.cs` e `UsuarioQueries.cs` |
| Regras | `src/Omniflow.Application/Usuarios/RegrasUsuario.cs` |
| DTOs | `src/Omniflow.Application/Dtos/Usuarios/UsuarioDtos.cs` |
| Contrato do repositório | `src/Omniflow.Application/Interfaces/Usuarios/IUsuariosRepository.cs` |
| SQL | `src/Omniflow.Infrastructure/Data/Usuarios/UsuariosRepository.cs` |
| Testes | `tests/Omniflow.Tests/UsuariosTests.cs` |

## Os projetos da solução

### `Omniflow.Domain`

Só constantes, sem dependências:

- `Situacoes.cs`: letras que representam a situação de solicitação, aprovação, ordem e link de senha. Exemplo: `SituacaoSolicitacao.Rascunho = 'R'`.
- `Modulos.cs`: o id de cada módulo do menu. É o mesmo id da tabela `ger_modulo`. Exemplo: `Modulos.Fornecedores = 13`.

### `Omniflow.Application`

Onde moram as regras de negócio. Usa duas bibliotecas:

- **MediatR**: cada ação é um objeto `Command` (muda algo) ou `Query` (só lê), atendido por uma classe `Handler`. O endpoint não sabe quem trata o pedido; ele só chama `sender.Send(new AlgumaCoisaCommand(...))`.
- **FluentValidation**: cada `Command` pode ter um `Validator` com as regras de formato (campo obrigatório, tamanho máximo, CPF válido…).

Pastas:

| Pasta | O que tem |
|---|---|
| `<Modulo>/` | commands, queries, handlers e regras do módulo |
| `Dtos/<Modulo>/` | objetos que entram e saem da API |
| `Interfaces/<Modulo>/` | contrato do repositório (o "o quê", sem SQL) |
| `Comum/` | utilitários compartilhados: `Documentos` (CPF e CNPJ), `Seguranca` (tokens), `ModeloEmail`, `AcessoCadastro` |
| `Exceptions/` | as três exceções de negócio (ver "Erros" abaixo) |
| `Behaviors/ValidationBehavior.cs` | roda os validators antes de qualquer handler |

Registro automático (`DependencyInjection.cs`): todo handler e todo validator do projeto é encontrado sozinho. Classes auxiliares, como `AcessoUsuarios` e `AcessoCadastro`, precisam de uma linha `services.AddScoped<...>()`.

### `Omniflow.Infrastructure`

Acesso ao banco com **Dapper** (SQL escrito à mão, sempre com parâmetros `@nome`, nunca concatenando valores do usuário).

- `Data/<Modulo>/<Modulo>Repository.cs`: implementa a interface da Application.
- `Data/Base/Auditoria.cs`: grava uma linha em `ger_log` para cada criação, alteração, ativação ou inativação.
- `DependencyInjection.cs`: liga cada interface ao seu repositório. **Repositório novo exige uma linha aqui.**
- `DefaultTypeMap.MatchNamesWithUnderscores = true`: a coluna `razao_social` vira a propriedade `RazaoSocial` sem configuração extra.

### `Omniflow.API`

- `Endpoints/<Modulo>/`: rotas HTTP com **Carter**. Cada classe que implementa `ICarterModule` é encontrada sozinha pelo `app.MapCarter()`.
- `Infra/TratadorExcecoes.cs`: transforma exceções em respostas HTTP (tabela abaixo).
- `Infra/UsuarioLogado.cs`: a extensão `usuario.IdUsuario()` lê o id do usuário de dentro do token.
- `Infra/TokenService.cs`: gera o token JWT do login.
- `Program.cs`: liga tudo, configura o JWT e os limites de requisição (login e portal público).

## O caminho de uma requisição, passo a passo

Exemplo: o admin cria um departamento com `POST /departamentos` e o corpo `{"nome": "Financeiro"}`.

1. **Autenticação.** O front envia o cabeçalho `Authorization: Bearer <token>`. Sem token válido, a API responde 401 antes de chegar ao endpoint.
2. **Endpoint** (`DepartamentosEndpoints.cs`): converte o JSON em `DepartamentoDadosInput`, pega o id do usuário logado e chama `sender.Send(new CriarDepartamentoCommand(dados) { IdUsuario = ... })`.
3. **Validação** (`ValidationBehavior`): roda o `CriarDepartamentoCommandValidator`. Se o nome estiver vazio, lança `ValidationException`, que vira **400** com os erros por campo.
4. **Handler** (`CriarDepartamentoCommandHandler`):
   1. confere a permissão com `AcessoCadastro.GarantirAsync(idUsuario, Modulos.Departamentos, ...)`; sem o módulo, a resposta é **403**;
   2. normaliza os dados (tira espaços sobrando);
   3. confere duplicidade no repositório; se já existir, lança `RegraNegocioException` (**422**);
   4. manda o repositório gravar.
5. **Repositório** (`DepartamentosRepository.CriarAsync`): abre uma transação, faz o `INSERT`, grava a auditoria em `ger_log` e confirma.
6. **Resposta**: o endpoint devolve **201 Created** com `{"id": 4}`.

## Erros: qual exceção usar

| Situação | Lance | Status HTTP | O front mostra |
|---|---|---|---|
| Formato inválido (vazio, grande demais, CPF errado) | deixe o **Validator** acusar | 400 | "Confira os campos destacados" e o erro embaixo de cada campo |
| Usuário sem o módulo | `AcessoNegadoException` | 403 | a mensagem da exceção |
| Registro não existe | `NaoEncontradoException` | 404 | a mensagem da exceção |
| Regra de negócio (duplicado, situação errada, alçada insuficiente) | `RegraNegocioException` | 422 | a mensagem da exceção |

A mensagem da exceção chega ao usuário final, no campo `detail` da resposta. Escreva frases completas e claras, em português, dizendo o que fazer. Exemplo: "Já existe um departamento com este nome."

Erros de validação chegam no campo `erros`, com a chave `Dados.Nome`. O front remove o prefixo `Dados.` e mostra a mensagem embaixo do campo `nome` (`errosPorCampo` em `web/src/app/core/avisos.ts`).

## Login e permissões

- **Login**: `POST /auth/login` com `{"login": "...", "senha": "..."}` devolve um `token` JWT. O front guarda o token e o interceptor `authInterceptor` (`web/src/app/core/auth.ts`) o envia em toda chamada para `/api`. Se a API responder 401, o front faz logout.
- **Permissão** é dado, não código. A tabela `ger_usuario_modulo` diz quais módulos cada usuário tem em cada filial. O id do módulo é o mesmo no banco (`ger_modulo`), no C# (`Domain/Modulos.cs`) e na URL do menu.
- **Menu**: `GET /auth/eu` devolve os módulos do usuário logado, e o front monta o menu com eles. Quem não tem um módulo nem vê o item no menu, e a API recusa a chamada com 403 se a pessoa tentar acessar direto.
- **Cadastros** (ids 10 a 14) valem para qualquer filial: ter o módulo em ao menos uma filial já libera o cadastro.

## Auditoria

Toda alteração em cadastro grava uma linha em `ger_log`:

| Coluna | Exemplo |
|---|---|
| `entidade` | `FORNECEDOR` |
| `id_registro` | `12` |
| `acao` | `CRIACAO`, `ALTERACAO`, `ATIVACAO` ou `INATIVACAO` |
| `id_usuario` | quem fez |
| `data_hora` | quando |

Para ver o histórico de um registro:

```sql
SELECT * FROM omniflow.ger_log WHERE entidade = 'FORNECEDOR' AND id_registro = 12 ORDER BY id;
```

**Nada é excluído de verdade.** Cadastros são inativados (`ativo = false`) para não quebrar o histórico de compras que aponta para eles.

## Front-end (`web/`)

| Pasta | O que tem |
|---|---|
| `src/styles.css` | cores (tokens da identidade Omniflow), classes base: `.btn`, `.btn-primario`, `.campo`, `.selo-*`, `.vidro`, `.titulo-pagina` |
| `src/app/core/` | `auth.ts` (login, guarda de rota, interceptor), `avisos.ts` (mensagens tipo "Ilha" e leitura de erros), `modelos.ts` (tipos TypeScript das respostas da API), `tema.ts` (claro/escuro) |
| `src/app/layout/` | `shell` (menu lateral e topo) |
| `src/app/paginas/<tela>/` | uma pasta por tela, com `.ts`, `.html`, `.css` e `.service.ts` |
| `src/app/shared/` | componentes reaproveitáveis: `dialogo`, `filtros`, `formatos` (máscaras de CPF, CNPJ, telefone), `icone`, `carregando` |
| `src/app/app.routes.ts` | rotas do front; a URL de cada cadastro é a mesma que está em `ger_modulo.url` |

Regras de tela (detalhes no `CLAUDE.md`):

- Tema claro é o padrão, e o escuro entra pela classe `.dark` no `<html>`. Toda tela precisa funcionar nos dois.
- Botão principal: fundo ciano com texto grafite, **nunca texto branco sobre ciano**.
- A página não rola; só a lista rola por dentro.
- O CSS de cada tela fica no próprio componente, com um prefixo de 3 letras (`usr-`, `dep-`, `fil-`, `frn-`, `alc-`).
- Sem biblioteca de UI: só os componentes de `shared/` e as classes de `styles.css`.
