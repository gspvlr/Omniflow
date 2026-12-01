# Fluxo de compras e estados

Uma compra passa por três coisas que têm situação própria: a **solicitação**, a **aprovação** e a **ordem de compra (OC)**. A situação é guardada numa letra, e as letras estão em `src/Omniflow.Domain/Situacoes.cs`.

## Visão geral do fluxo

```mermaid
flowchart LR
    A["Solicitante cria<br/>e envia"] --> B["Comprador assume<br/>e cota"]
    B --> C["Solicitante compara<br/>e escolhe aprovador"]
    C --> D["Aprovador aprova<br/>ou reprova"]
    D --> E["Comprador emite<br/>e envia a OC"]
    E --> F["Fornecedor responde<br/>pelo link"]
    F --> G["Recebimento"]
```

Exemplo com os usuários de teste: Ana pede → Bruno cota → Ana escolhe → Carla aprova → Bruno emite e envia → o fornecedor responde pelo celular → Bruno registra o recebimento.

## Solicitação (`cmp_solicitacao.situacao`)

| Letra | Constante | Significado |
|---|---|---|
| `R` | `Rascunho` | criada, ainda não enviada; só o solicitante vê |
| `C` | `AguardandoCotacao` | na fila de cotação da filial |
| `Q` | `EmCotacao` | um comprador assumiu e está cotando |
| `S` | `AguardandoEscolha` | propostas prontas; o solicitante escolhe |
| `E` | `EmAprovacao` | aguardando o aprovador |
| `A` | `Aprovada` | aprovada; o comprador pode emitir a OC |
| `O` | `OrdemEmitida` | a OC foi emitida |
| `X` | `Reprovada` | o aprovador reprovou |
| `K` | `Cancelada` | o solicitante cancelou (fim) |

```mermaid
stateDiagram-v2
    [*] --> R: criar
    R --> C: enviar
    C --> Q: assumir (comprador)
    Q --> C: devolver à fila, com motivo
    Q --> S: enviar propostas
    S --> Q: pedir mais cotações, com motivo
    S --> E: escolher proposta e aprovador
    E --> S: puxar de volta
    E --> A: aprovar
    E --> X: reprovar, com justificativa
    X --> S: reabrir a escolha
    A --> O: emitir OC
    O --> A: OC cancelada
    R --> K: cancelar
    C --> K: cancelar
    Q --> K: cancelar
    S --> K: cancelar
    X --> K: cancelar
    K --> [*]
```

| Transição | Rota | Quem pode | Arquivo do handler |
|---|---|---|---|
| criar / editar (`R`) | `POST /solicitacoes`, `PUT /solicitacoes/{id}` | quem tem o módulo Solicitações na filial | `Solicitacoes/Commands/CriarSolicitacaoCommand.cs`, `EditarSolicitacaoCommand.cs` |
| `R → C` | `POST /solicitacoes/{id}/enviar` | solicitante | `EnviarSolicitacaoCommand.cs` |
| `C → Q` | `POST /solicitacoes/{id}/assumir` | comprador da filial | `Cotacoes/Commands/FluxoCotacaoCommands.cs` |
| `Q → C` | `POST /solicitacoes/{id}/devolver` | o comprador que assumiu | `FluxoCotacaoCommands.cs` |
| `Q → S` | `POST /solicitacoes/{id}/enviar-propostas` | o comprador que assumiu | `FluxoCotacaoCommands.cs` |
| `S → Q` | `POST /solicitacoes/{id}/pedir-cotacoes` | solicitante | `Solicitacoes/Commands/PedirCotacoesCommand.cs` |
| `S → E` | `POST /solicitacoes/{id}/escolher` | solicitante | `Aprovacoes/Commands/EscolherPropostaCommand.cs` |
| `E → S` | `POST /solicitacoes/{id}/puxar-de-volta` | solicitante | `Aprovacoes/Commands/RetornoEscolhaCommands.cs` |
| `E → A` / `E → X` | `POST /solicitacoes/{id}/aprovar` / `reprovar` | aprovador ou superior dele (ver [alçada](alcada.md)) | `Aprovacoes/Commands/DecidirAprovacaoCommand.cs` |
| `X → S` | `POST /solicitacoes/{id}/reabrir` | solicitante | `RetornoEscolhaCommands.cs` |
| `A → O` | `POST /solicitacoes/{id}/emitir-oc` | comprador | `Ordens/Commands/OrdemCommands.cs` |
| `→ K` | `POST /solicitacoes/{id}/cancelar` | solicitante | `Solicitacoes/Commands/CancelarSolicitacaoCommand.cs` |

**Como a troca de situação é gravada.** Toda transição passa pelo método privado `TransicionarAsync(id, de, para, …)` de `SolicitacoesRepository` ou `OrdensRepository`. O `UPDATE` só acontece se a situação atual ainda for a esperada (`WHERE situacao = @de`). Se duas pessoas clicarem ao mesmo tempo, só uma consegue, e a outra recebe "A solicitação mudou de situação. Atualize a tela." Cada transição também grava uma linha em `ger_log` e, quando faz sentido, uma notificação em `ger_notificacao`.

## Aprovação (`cmp_aprovacao.situacao`)

Ao escolher, o solicitante cria um nível de aprovação (`nivel`) apontando para o aprovador, com o valor da proposta e uma cópia do valor da alçada naquele momento (`valor_alcada_snapshot`, só para histórico).

| Letra | Significado |
|---|---|
| `P` | pendente |
| `A` | aprovada |
| `R` | reprovada |
| `I` | ignorada: o solicitante puxou de volta antes da decisão |

## Ordem de compra (`cmp_ordem.situacao`)

| Letra | Constante | Significado |
|---|---|---|
| `E` | `Emitida` | criada a partir da proposta aprovada; o comprador ainda pode ajustar |
| `F` | `EnviadaFornecedor` | link enviado ao fornecedor; aguardando resposta |
| `C` | `Confirmada` | o fornecedor confirmou tudo |
| `D` | `ConfirmadaComDivergencia` | o fornecedor confirmou com quantidade menor ou prazo depois da previsão |
| `N` | `RecusadaFornecedor` | o fornecedor recusou, com motivo |
| `R` | `Recebida` | a entrega foi registrada (fim) |
| `X` | `Cancelada` | o comprador cancelou (fim) |

```mermaid
stateDiagram-v2
    [*] --> E: emitir OC
    E --> F: enviar ao fornecedor
    F --> F: reenviar (link novo, o antigo é revogado)
    F --> C: fornecedor confirma tudo
    F --> D: fornecedor confirma com divergência
    F --> N: fornecedor recusa
    D --> C: comprador aceita a divergência
    C --> R: registrar recebimento
    E --> X: cancelar
    F --> X: cancelar
    D --> X: cancelar
    N --> X: cancelar
    R --> [*]
    X --> [*]
```

| Transição | Rota | Detalhe |
|---|---|---|
| emitir | `POST /solicitacoes/{id}/emitir-oc` | copia itens, valores, e-mail e contato do fornecedor |
| ajustar (só em `E`) | `PUT /ordens/{id}` | contato, pagamento, frete, desconto, previsão; o total não pode passar do valor aprovado (`RegrasOrdem.CalcularTotal`) |
| `E/F → F` | `POST /ordens/{id}/enviar` | gera o link do fornecedor e manda por e-mail (ver [links mágicos](link-magico.md)) |
| `F → C/D/N` | `POST /publico/oc/{token}/resposta` | o fornecedor responde, sem login; `RegrasOrdem.AvaliarResposta` decide entre C, D e N |
| `D → C` | `POST /ordens/{id}/aceitar-divergencia` | o comprador aceita o que o fornecedor pode entregar |
| `C → R` | `POST /ordens/{id}/receber` | grava quem recebeu e quando, e fecha a solicitação (`data_conclusao`) |
| `→ X` | `POST /ordens/{id}/cancelar` | revoga os links e devolve a solicitação para `A`, para permitir emitir outra OC |

**Quando a resposta do fornecedor é divergente (`D`):** quando algum item tem quantidade confirmada menor que a pedida, ou prazo de entrega depois da previsão da OC. Se nenhum item for confirmado, o fornecedor precisa usar "recusar".

**Trava no banco:** a restrição `ck_cmp_ordem_valor` impede, no próprio PostgreSQL, que o total da OC passe do valor aprovado.
