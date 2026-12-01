# Testes automáticos

Os testes ficam em `tests/Omniflow.Tests` (xUnit). A maioria é **de integração**: sobe a API inteira na memória e conversa com o PostgreSQL de verdade do Docker. Assim o teste confere o caminho completo: rota, validação, regra, SQL e banco.

## Como rodar

```bash
docker compose up -d
```

```bash
dotnet test
```

Para rodar só um arquivo ou um teste:

```bash
dotnet test --filter "FullyQualifiedName~DepartamentosTests"
```

```bash
dotnet test --filter "FullyQualifiedName~Admin_cria_fornecedor_e_alcada_e_eles_aparecem_no_fluxo"
```

O banco precisa estar no ar e criado com **todos** os scripts de `database/init/`. Se algum script mudou depois que você criou o banco, os testes vão falhar de um jeito estranho: recrie com `docker compose down -v` e `docker compose up -d`.

## As peças

### `ApiFixture.cs`

Sobe a API uma vez para todos os testes (`WebApplicationFactory<Program>`) e oferece:

| Membro | Para que serve |
|---|---|
| `ClienteAsync("ana")` | devolve um `HttpClient` já logado como aquele usuário (o token é guardado e reaproveitado) |
| `SqlAsync<T>(sql, parametros)` | executa um SQL e devolve o primeiro valor; serve para conferir o banco ou preparar uma situação difícil de criar pela API (ex.: expirar um link) |
| `Emails` | troca o envio de e-mail real por uma fila na memória (`EmailFalso`); o teste lê o link de dentro do e-mail |
| `ApiFixture.Senha` | a senha de todos os usuários do seed: `Omniflow@2026` |

Também aumenta o limite de login para 1000 por minuto, para os testes não tomarem 429.

Toda classe de teste de integração começa assim:

```csharp
[Collection("api")]
public class DepartamentosTests(ApiFixture api)
```

O `[Collection("api")]` faz todas as classes dividirem a mesma API e **rodarem uma de cada vez**, o que evita disputa no banco.

### `Cenario.cs`

Atalhos para montar o fluxo: `Solicitacao(...)` (corpo padrão de solicitação), `CriarSolicitacaoAsync`, `CriarEnviadaAsync` e a extensão `resposta.JsonAsync()`.

### `GeradorDocumentos.cs`

Gera dados únicos e válidos para cada execução: `NovoCnpj()`, `NovoCpf()`, `ComMascaraCnpj(...)`, `ComMascaraCpf(...)` e `Sufixo()` (8 caracteres aleatórios para nomes). O cálculo do dígito verificador aqui é **independente** do código da aplicação de propósito: se os dois concordam, a regra está certa.

## Regras de ouro (para um teste não quebrar o outro)

O banco **não é zerado** entre execuções. Tudo o que um teste cria fica lá. Por isso:

1. **Crie seus próprios dados** com nomes únicos (`$"Departamento {GeradorDocumentos.Sufixo()}"`). Nunca dependa de "o primeiro da lista".
2. **Nunca altere nem inative registros do `02-seed.sql`.** Outros testes contam com eles. Exemplo: `AprovacoesTests` espera que os elegíveis de TI/Matriz sejam exatamente Carla e Diego; se alguém criar uma alçada nova em TI/Matriz, ele quebra.
3. Pelo mesmo motivo, o `04-demo.sql` só cria alçadas em **departamentos novos** e não deixa nada pendente para Ana, Bruno, Carla e Diego.
4. Confira **o que mudou**, não totais globais. Em vez de "existem 5 fornecedores", confira "o fornecedor que criei aparece na busca".

## Usuários do seed

| Login | Papel nos testes |
|---|---|
| `admin` | tem todos os cadastros (módulos 10 a 14) |
| `ana` | solicitante de TI na Matriz; **não** tem cadastros (usada para testar 403) |
| `bruno` | comprador |
| `carla` | aprovadora de TI (R$ 10 mil) e Manutenção (R$ 5 mil) na Matriz |
| `diego` | diretor, alçada de R$ 100 mil, gestor da Carla |

## O que cada arquivo cobre

| Arquivo | Tipo | Cobre |
|---|---|---|
| `SolicitacoesTests.cs` | integração | criar, editar, enviar, cancelar, visibilidade por filial |
| `CotacoesTests.cs` | integração | assumir, devolver, propostas, enviar para escolha |
| `RegrasPropostaTests.cs` | unidade | cálculo dos totais da proposta e "menor preço completo" |
| `AprovacoesTests.cs` | integração | elegíveis, escolha, aprovar/reprovar, superior, autoaprovação, revalidação |
| `OrdensTests.cs` | integração | emitir, enviar, link do fornecedor, divergência, receber, cancelar |
| `RegrasOrdemTests.cs` | unidade | total da OC, avaliação da resposta do fornecedor, tokens |
| `UsuariosTests.cs` | integração | cadastro de usuários e links de senha |
| `DocumentosTests.cs` | unidade | CPF, CNPJ e "CPF ou CNPJ" válidos |
| `DepartamentosTests.cs` | integração | cadastro de departamentos |
| `FiliaisTests.cs` | integração | cadastro de filiais |
| `FornecedoresTests.cs` | integração | cadastro de fornecedores e efeito na cotação |
| `AlcadasTests.cs` | integração | cadastro de alçadas e o critério de pronto: do cadastro até a aprovação |
| `SeedDemonstracaoTests.cs` | integração | o banco tem os dados da demonstração (`04-demo.sql`) |

As regras de cada cadastro que esses testes conferem estão descritas em [Cadastros](cadastros.md).

## Escrevendo um teste novo

Modelo de teste de integração:

```csharp
[Fact]
public async Task Admin_cria_e_consulta_departamento()
{
    var admin = await api.ClienteAsync("admin");
    var nome = $"Departamento {GeradorDocumentos.Sufixo()}";

    var criado = await admin.PostAsJsonAsync("/departamentos", new { nome });
    Assert.Equal(HttpStatusCode.Created, criado.StatusCode);
    var id = (await criado.JsonAsync()).GetProperty("id").GetInt64();

    var lido = await (await admin.GetAsync($"/departamentos/{id}")).JsonAsync();
    Assert.Equal(nome, lido.GetProperty("nome").GetString());
}
```

- O nome do método descreve o comportamento em português, com `_` entre as palavras.
- Organize em três blocos: preparar, agir, conferir.
- Para conferir uma mensagem de erro 422, leia `detail`; para um 400, leia `erros` (ex.: `erros.GetProperty("Dados.Nome")`).

## Quando um teste falha

| Sintoma | Causa provável |
|---|---|
| Todos falham com erro de conexão | o Docker não está no ar (`docker compose up -d`) |
| Falha com "coluna/tabela não existe" | o banco foi criado antes de um script novo; recrie com `down -v` |
| `SeedDemonstracaoTests` falha | o banco foi criado antes do `04-demo.sql`; recrie com `down -v` |
| Falha só quando roda junto com os outros | algum teste está mexendo em dado do seed (regra de ouro 2) |
| 429 Too Many Requests | algum teste criou um cliente sem passar pelo `ApiFixture` |
