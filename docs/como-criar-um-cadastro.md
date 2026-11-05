# Como criar um cadastro novo

Receita passo a passo. O exemplo é o cadastro de **Departamentos**, o mais simples do projeto. Abra os arquivos reais citados em cada passo e copie a estrutura deles.

Suponha que você vai criar o cadastro de **Centros de custo**. Em todos os passos, troque `Departamento` por `CentroCusto` e `Departamentos` por `CentrosCusto`.

## Antes de começar

1. **Escreva os testes primeiro** (passo 1). Eles descrevem o comportamento esperado, e você vai saber que terminou quando todos passarem.
2. Confira se a tabela já existe em `database/init/01-schema.sql`. Se não existir, você vai precisar de um script novo (passo 2).
3. Confira se o módulo já existe em `ger_modulo` (fim do `01-schema.sql`) e em `src/Omniflow.Domain/Modulos.cs`.

## Passo 1 — Testes

Crie `tests/Omniflow.Tests/CentrosCustoTests.cs` copiando `DepartamentosTests.cs`. Cubra no mínimo:

- quem não tem o módulo recebe 403 (use o login `ana`);
- criar, consultar e editar (201, 200, 204);
- id inexistente devolve 404;
- campo obrigatório vazio devolve 400;
- duplicado devolve 422;
- inativar e reativar, e o efeito disso nas listas do fluxo;
- a auditoria em `ger_log`.

Regras para os testes não atrapalharem uns aos outros (detalhes em [Testes](testes.md)):

- gere nomes e documentos únicos com `GeradorDocumentos.Sufixo()`, `NovoCnpj()` e `NovoCpf()`;
- **nunca inative nem altere** registros do `02-seed.sql`; crie os seus.

Rode `dotnet test` e veja os testes novos falharem. Isso é o esperado neste passo.

## Passo 2 — Banco (só se precisar)

Se a tabela não existe, crie um script novo, por exemplo `database/init/05-centros-custo.sql`, começando com:

```sql
SET search_path TO omniflow;
```

Nunca edite um script antigo para mudar estrutura: quem já tem o banco criado não receberia a mudança. Depois, todo mundo precisa recriar o banco (`docker compose down -v` e `docker compose up -d`).

Se for um módulo novo do menu, inclua também a linha em `ger_modulo` e a constante em `Domain/Modulos.cs`, com o **mesmo id** nos dois.

## Passo 3 — DTOs

`src/Omniflow.Application/Dtos/Departamentos/DepartamentoDtos.cs` tem dois tipos:

- **`DepartamentoDto`**: o que sai da API (id, campos, `ativo`, `dataCriacao`). É uma classe com propriedades `{ get; init; }`, para o Dapper conseguir preencher.
- **`DepartamentoDadosInput`**: o que entra no `POST` e no `PUT`. É um `record` só com os campos editáveis.

## Passo 4 — Interface do repositório

`src/Omniflow.Application/Interfaces/Departamentos/IDepartamentosRepository.cs` lista o que a regra de negócio precisa do banco, sem SQL:

```csharp
Task<IEnumerable<DepartamentoDto>> ListarAsync();
Task<DepartamentoDto?> ObterAsync(long id);
Task<bool> NomeEmUsoAsync(long? id, string nome);
Task<long> CriarAsync(DepartamentoDadosInput dados, long idUsuarioLogado);
Task<bool> EditarAsync(long id, DepartamentoDadosInput dados, long idUsuarioLogado);
Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado);
```

Convenções que se repetem em todos os repositórios:

- `…EmUsoAsync(long? id, …)`: o `id` é o do próprio registro na edição, para ele não "conflitar consigo mesmo". Na criação, passe `null`.
- `EditarAsync` e `AlterarSituacaoAsync` devolvem `false` quando nenhuma linha mudou. O handler transforma esse `false` em 404 ou 422.

## Passo 5 — Regras (normalizar e validar)

`src/Omniflow.Application/Departamentos/RegrasDepartamento.cs` tem:

- `Normalizar(dados)`: devolve uma cópia limpa (sem espaços sobrando, documento só com dígitos, opcionais vazios como `null`). Use `Documentos.Digitos(...)` para tirar máscaras.
- `DepartamentoDadosValidator`: as regras de formato com FluentValidation (`NotEmpty`, `MaximumLength`, `Must(Documentos.CnpjValido)`…). As mensagens precisam estar em português e explicar o que fazer.

## Passo 6 — Commands e queries

`src/Omniflow.Application/Departamentos/DepartamentoCommands.cs` e `DepartamentoQueries.cs`. Cada ação tem um `record` com os dados e um `Handler` com a lógica. O handler de criação, por exemplo:

1. `await acesso.GarantirAsync(request.IdUsuario, Modulos.Departamentos, "departamentos");` (403 se não tiver o módulo);
2. `var dados = RegrasDepartamento.Normalizar(request.Dados);`
3. se `await repository.NomeEmUsoAsync(null, dados.Nome)`, lança `RegraNegocioException("Já existe um departamento com este nome.")`;
4. `return await repository.CriarAsync(dados, request.IdUsuario);`

O validator do command reaproveita o validator dos dados: `RuleFor(x => x.Dados).NotNull().SetValidator(new DepartamentoDadosValidator());`. Assim os erros chegam ao front com a chave `Dados.Nome`.

**Não registre nada:** handlers e validators são encontrados sozinhos.

## Passo 7 — Repositório (SQL)

`src/Omniflow.Infrastructure/Data/Departamentos/DepartamentosRepository.cs`. Copie o padrão de `UsuariosRepository.cs`:

- abra a conexão com `await using var conexao = await dataSource.OpenConnectionAsync();`;
- **sempre** use parâmetros (`@nome`), nunca junte texto do usuário ao SQL;
- operações que gravam usam transação e chamam `Auditoria.RegistrarAsync(conexao, transacao, "DEPARTAMENTO", id, "CRIACAO", idUsuarioLogado)` antes do `CommitAsync()`;
- na troca de situação, o `WHERE ativo <> @ativo` faz o `UPDATE` não mexer em nada se já estiver na situação pedida, e aí o método devolve `false`.

**Registre** o repositório em `src/Omniflow.Infrastructure/DependencyInjection.cs`:

```csharp
services.AddScoped<IDepartamentosRepository, DepartamentosRepository>();
```

## Passo 8 — Rotas

`src/Omniflow.API/Endpoints/Departamentos/DepartamentosEndpoints.cs`: uma classe `ICarterModule` com o grupo `app.MapGroup("/departamentos").RequireAuthorization()` e as cinco rotas. Cada rota só converte HTTP em command ou query; **nenhuma regra mora aqui**. O corpo da rota de situação reaproveita o `SituacaoRequest` de `Endpoints/Usuarios/UsuariosEndpoints.cs`.

Rode `dotnet test`. Os testes do passo 1 precisam ficar verdes.

## Passo 9 — Tela

1. Tipos em `web/src/app/core/modelos.ts`.
2. Serviço `web/src/app/paginas/departamentos/departamentos.service.ts` (copie `usuarios.service.ts`).
3. Componente `departamentos.ts`, `.html` e `.css` (copie `paginas/usuarios` e apague o que não se aplica). Use um prefixo de 3 letras novo no CSS.
4. Rota em `web/src/app/app.routes.ts`, com a mesma URL de `ger_modulo.url`:

   ```ts
   { path: 'cadastros/departamentos', loadComponent: () => import('./paginas/departamentos/departamentos').then(m => m.Departamentos) },
   ```

5. Rode `npm run build` dentro de `web/` e confira a tela nos temas claro e escuro, em 1920, 1366 e 390 px de largura.

## Passo 10 — Documentação

Acrescente o cadastro novo em [Cadastros](cadastros.md) e, se criou tabela, em [Modelo de dados](modelo-de-dados.md).

## Lista de conferência

- [ ] Testes escritos antes e todos verdes (`dotnet test`)
- [ ] 403 para quem não tem o módulo
- [ ] Mensagens de erro claras e em português
- [ ] Auditoria em `ger_log`
- [ ] Repositório registrado no `DependencyInjection.cs`
- [ ] Rota do front com a mesma URL do `ger_modulo`
- [ ] Tela conferida nos dois temas e nas três larguras
- [ ] Nenhum comentário no código
- [ ] Documentação atualizada
