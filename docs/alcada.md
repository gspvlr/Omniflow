# Regra de alçada

**Alçada** é o valor máximo que uma pessoa pode aprovar numa compra. Ela vale para uma combinação de **usuário × departamento × filial** e fica na tabela `cmp_alcada`. O cadastro está em [Cadastros → Alçadas](cadastros.md#alçadas).

Exemplo do seed (`02-seed.sql`):

| Usuário | Departamento | Filial | Valor |
|---|---|---|---|
| Carla | TI | Matriz | R$ 10.000 |
| Carla | Manutenção | Matriz | R$ 5.000 |
| Diego | TI, Manutenção e Administrativo | Matriz | R$ 100.000 |
| Diego | TI | São Paulo | R$ 100.000 |

## 1. Quem aparece como aprovador possível (elegíveis)

Quando o solicitante escolhe uma proposta, a tela chama `GET /solicitacoes/{id}/aprovadores-elegiveis?idCotacao=…`. Aparecem os usuários que atendem **todas** as condições:

1. têm alçada **ativa** no **mesmo departamento e filial** da solicitação;
2. o valor da alçada é **maior ou igual** ao valor total da proposta;
3. estão **ativos**;
4. **não são o próprio solicitante** (bloqueio de autoaprovação).

A lista vem ordenada pelo menor valor de alçada primeiro, para incentivar quem tem a alçada mais justa.

SQL: `AprovacoesRepository.ListarElegiveisAsync`.

Exemplo: Ana (TI, Matriz) escolhe uma proposta de R$ 8.740. Carla (R$ 10 mil) e Diego (R$ 100 mil) aparecem. Se a proposta for de R$ 13.000, só Diego aparece.

## 2. Validação na escolha

Em `POST /solicitacoes/{id}/escolher` (`EscolherPropostaCommand.cs`), a API confere de novo, para não depender da tela:

- a proposta pertence à solicitação e não está vencida;
- se a proposta **não** for a completa de menor valor, o motivo é obrigatório;
- o aprovador não é o próprio solicitante;
- o aprovador tem alçada ativa e suficiente (`ObterAlcadaSuficienteAsync`).

Se tudo passar, é criado um registro pendente em `cmp_aprovacao`, guardando o valor e uma cópia do valor da alçada (`valor_alcada_snapshot`, só para histórico).

## 3. Quem pode decidir

Em `POST /solicitacoes/{id}/aprovar` ou `reprovar` (`DecidirAprovacaoCommand.cs`):

- **O aprovador escolhido** pode decidir.
- **Um superior dele** também pode decidir no lugar dele. Superior é qualquer pessoa acima na cadeia de gestores (`ger_usuario.id_gestor`), em até 20 níveis: o gestor, o gestor do gestor, e assim por diante. Quando isso acontece, a aprovação guarda quem foi substituído, e a tela mostra o selo "como superior".
- **O solicitante nunca** decide a própria solicitação.
- Qualquer outra pessoa recebe 403.

## 4. Revalidação na decisão

Na hora de aprovar ou reprovar, a API confere **de novo** a alçada de **quem está decidindo**, com o valor da aprovação. Se ela não cobrir mais o valor, porque foi inativada ou reduzida depois da escolha, a resposta é 422: "Sua alçada não cobre R$ … neste departamento e filial."

Isso existe porque a alçada pode mudar entre a escolha e a decisão. Para destravar, o administrador reativa ou aumenta a alçada, ou o solicitante puxa a solicitação de volta e escolhe outro aprovador.

## 5. O que o aprovador vê como pendente

`GET /aprovacoes/pendentes` (`AprovacoesRepository.ListarPendentesAsync`) mostra:

- as aprovações pendentes em que a pessoa é o aprovador escolhido;
- as pendentes de **subordinados** dela, **desde que** a alçada dela cubra aquele valor, departamento e filial.

Solicitações em que a pessoa é a solicitante nunca aparecem.

## Resumo para manutenção

| Mudou… | Efeito |
|---|---|
| Alçada criada ou aumentada | aparece na hora nos elegíveis e nas pendências como superior |
| Alçada inativada ou reduzida | some dos elegíveis; a pessoa não consegue decidir o que já estava com ela |
| Usuário inativado | some dos elegíveis (e também não consegue entrar no sistema) |
| Gestor trocado no cadastro de usuário | muda quem pode decidir "como superior" |

Os testes que garantem essas regras estão em `tests/Omniflow.Tests/AprovacoesTests.cs` e `AlcadasTests.cs` (o teste `Admin_cria_fornecedor_e_alcada_e_eles_aparecem_no_fluxo` cobre do cadastro até a aprovação).
