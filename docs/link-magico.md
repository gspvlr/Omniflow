# Links mágicos

O Omniflow manda dois tipos de link por e-mail que funcionam **sem login**:

| Link | Para quem | Para que | URL |
|---|---|---|---|
| Link de senha | usuário interno | definir a primeira senha ou redefinir uma esquecida | `{App:UrlFront}/definir-senha/{token}` |
| Link do fornecedor | fornecedor | ver a OC e confirmar ou recusar | `{Fornecedor:UrlPortal}/{token}` |

Os dois seguem a mesma ideia de segurança.

## Como o token é gerado e guardado

`src/Omniflow.Application/Comum/Seguranca.cs`:

1. `GerarToken()` sorteia **32 bytes aleatórios** com `RandomNumberGenerator` (gerador criptográfico) e os transforma em texto Base64Url (seguro para URL). Esse é o `token` que vai no e-mail.
2. `HashToken(token)` calcula o **SHA-256** do token, em 64 caracteres hexadecimais. **Só o hash vai para o banco** (`token_hash`).
3. Quando alguém abre o link, a API calcula o hash do token recebido e procura esse hash no banco.

**Por que guardar só o hash?** Se alguém conseguir ler o banco (um backup vazado, por exemplo), não consegue montar um link válido: o hash não volta a ser o token. É a mesma ideia de nunca guardar senha em texto puro.

**Por que 32 bytes?** São 2²⁵⁶ possibilidades, o que torna impossível adivinhar um link. Mesmo assim, as rotas sem login têm limite de requisições por IP (abaixo).

## Link de senha

Tabela `ger_usuario_token` (criada em `03-usuarios.sql`). Código em `src/Omniflow.Application/Auth/LinkSenha.cs`.

| Finalidade | Letra | Quando é criado | Validade |
|---|---|---|---|
| Definir | `D` | o admin cria um usuário ou pede "reenviar convite" | 72 horas |
| Redefinir | `R` | o usuário usa "Esqueci minha senha" | 1 hora |

Regras:

- **Um link vivo por usuário.** Ao criar um link novo, `AuthRepository.CriarTokenSenhaAsync` expira os anteriores daquele usuário que ainda não foram usados.
- **Uso único.** Ao definir a senha, a coluna `usado_em` é preenchida. O `UPDATE` só acontece se `usado_em IS NULL AND expira_em > now()`, então dois cliques ao mesmo tempo não usam o link duas vezes.
- **Usuário inativo** não consegue usar o link (a consulta exige `u.ativo`).
- **"Esqueci minha senha" não revela se o usuário existe:** a rota responde 202 sempre, exista o login/e-mail ou não.
- Se o e-mail falhar, o usuário é criado assim mesmo e a tela avisa para usar "reenviar convite".

Rotas (`Endpoints/Auth/SenhaPorLinkEndpoints.cs`, todas sem login e com o limite `login`):

| Rota | O que faz |
|---|---|
| `POST /auth/esqueci-senha` | `{ "identificacao": "login ou e-mail" }` → 202 |
| `GET /auth/definir-senha/{token}` | valida o link e devolve o primeiro nome e a finalidade, para a tela dar "Olá, Ana" |
| `POST /auth/definir-senha` | `{ "token", "novaSenha" }` → 204; a senha precisa de 8+ caracteres, com letras e números |

Mensagens (404): "Link inválido.", "Este link já foi usado…", "Este link expirou…".

## Link do fornecedor

Tabela `cmp_ordem_link`. Código em `Ordens/Commands/EnviarOrdemCommand.cs` (envio) e `Fornecedor/PortalFornecedor.cs` (uso).

Ciclo de vida:

```mermaid
stateDiagram-v2
    [*] --> Valido: comprador envia a OC
    Valido --> Revogado: comprador reenvia (novo link) ou cancela a OC
    Valido --> Expirado: passou de Fornecedor:ValidadeLinkDias
    Valido --> Respondido: fornecedor confirma ou recusa
    Revogado --> [*]
    Expirado --> [*]
    Respondido --> [*]
```

Regras:

- **Validade:** `Fornecedor:ValidadeLinkDias` no `appsettings.json` (7 dias).
- **Reenviar revoga o anterior.** `OrdensRepository.EnviarAsync` roda `RevogarLinks` (`revogado = TRUE` nos links da OC) e insere o novo, na mesma transação. Quem abrir o link antigo vê "Este link foi substituído por um mais recente. Use o último e-mail recebido."
- **Cancelar a OC também revoga** todos os links dela.
- **Resposta única.** `ResponderAsync` só grava se `data_resposta IS NULL AND NOT revogado AND expira_em > now()` e se a OC ainda estiver em `F`. Uma segunda resposta recebe 422: "Esta ordem de compra já foi respondida."
- **Rastreio:** `primeiro_acesso` e `ultimo_acesso` são atualizados a cada visita; `data_resposta` e `ip_resposta` guardam quando e de onde veio a resposta. O comprador vê isso na tela da OC.
- **E-mail falhou?** O link é criado assim mesmo e a API devolve `enviado: false` com o link, para o comprador copiar e mandar por outro meio.

Rotas (`Endpoints/Fornecedor/PortalFornecedorEndpoints.cs`, sem login, limite `publico`):

| Rota | O que faz |
|---|---|
| `GET /publico/oc/{token}` | mostra a OC (filial, itens, valores) e marca o acesso |
| `POST /publico/oc/{token}/resposta` | confirma itens (quantidade, prazo, marca/modelo) ou recusa com motivo; devolve a nova situação (`C`, `D` ou `N`) |

## Limites de requisição

Configurados em `Program.cs` (`AddRateLimiter`), contados por IP, em janelas de 1 minuto. Passou do limite, a resposta é **429**.

| Política | Limite | Onde |
|---|---|---|
| `login` | `Limites:LoginPorMinuto` (10) | `/auth/login`, `/auth/esqueci-senha`, `/auth/definir-senha` |
| `publico` | 30 | `/publico/oc/*` |

## Para testar à mão

1. Suba o ambiente ([Ambiente](ambiente.md)). Os e-mails não saem de verdade: ficam no **Mailpit**, em `http://localhost:8025`.
2. Peça "Esqueci minha senha" na tela de login, ou envie uma OC ao fornecedor.
3. Abra o e-mail no Mailpit e clique no link.

Para simular um link expirado no banco:

```sql
UPDATE omniflow.cmp_ordem_link SET expira_em = now() - interval '1 minute' WHERE id_ordem = 10;
```

Os testes automáticos que cobrem essas regras estão em `OrdensTests.cs`, `RegrasOrdemTests.cs` e `UsuariosTests.cs`.
