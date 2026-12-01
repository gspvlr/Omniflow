# Cadastros

Referência completa dos cadastros: o que cada um guarda, suas rotas, regras e mensagens, e onde está o código.

Os cinco cadastros seguem o mesmo padrão, então quem entende um entende todos:

| Cadastro | Módulo (id) | Rota da API | Tela | Tabela |
|---|---|---|---|---|
| Usuários | 10 | `/usuarios` | `/cadastros/usuarios` | `ger_usuario` + `ger_usuario_modulo` |
| Filiais | 11 | `/filiais` | `/cadastros/filiais` | `ger_filial` |
| Departamentos | 12 | `/departamentos` | `/cadastros/departamentos` | `ger_departamento` |
| Fornecedores | 13 | `/fornecedores` | `/cadastros/fornecedores` | `cmp_fornecedor` |
| Alçadas | 14 | `/alcadas` | `/cadastros/alcadas` | `cmp_alcada` |

## O que todos têm em comum

**Permissão.** Só quem tem o módulo do cadastro em pelo menos uma filial consegue usar as rotas. Quem não tem recebe **403** com a mensagem "Você não tem acesso ao cadastro de …". O `admin` tem todos os módulos. Para dar acesso a alguém, marque o módulo no cadastro do usuário.

**Rotas.** Todos os cadastros têm estas cinco rotas (as alçadas têm mais uma, `/apoio`):

| Método e rota | O que faz | Resposta de sucesso |
|---|---|---|
| `GET /<cadastro>` | lista todos, ativos e inativos | 200 com uma lista |
| `GET /<cadastro>/{id}` | um registro | 200, ou 404 se não existir |
| `POST /<cadastro>` | cria | 201 com `{"id": 123}` |
| `PUT /<cadastro>/{id}` | edita | 204, ou 404 se não existir |
| `PUT /<cadastro>/{id}/situacao` | ativa ou inativa, com o corpo `{"ativo": false}` | 204; 422 se já estiver na situação pedida; 404 se não existir |

**Nada é apagado.** Inativar tira o registro das opções do dia a dia, mas mantém o histórico das compras que já usaram ele. Reativar devolve o registro às opções.

**Espaços e máscaras.** Antes de gravar, a API tira os espaços do começo e do fim e junta espaços repetidos nos nomes. CPF, CNPJ e telefone são gravados **só com os dígitos**: o front pode mandar `11.222.333/0001-81`, e o banco guarda `11222333000181`. E-mails são gravados em minúsculas. Campos opcionais vazios são gravados como `null`.

**Auditoria.** Criar, editar, ativar e inativar grava uma linha em `ger_log`, com as ações `CRIACAO`, `ALTERACAO`, `ATIVACAO` e `INATIVACAO` (ver [Arquitetura](arquitetura.md#auditoria)).

**Rotas `/geral/*`.** São outra coisa: listas curtas, **só de ativos**, que as telas do fluxo usam para preencher campos de seleção (`/geral/departamentos`, `/geral/filiais?modulo=`, `/geral/fornecedores?busca=`). Exigem só estar logado, sem módulo de cadastro.

---

## Departamentos

Agrupam solicitações e definem o escopo das alçadas.

**Campos**

| Campo JSON | Coluna | Regra |
|---|---|---|
| `nome` | `nome` | obrigatório, até 100 caracteres, único sem diferenciar maiúsculas de minúsculas |

**Exemplo**

```http
POST /departamentos
{ "nome": "Financeiro" }
```

```json
GET /departamentos/4
{ "id": 4, "nome": "Financeiro", "ativo": true, "dataCriacao": "2026-11-05T10:00:00-03:00" }
```

**Mensagens**

| Situação | Status | Mensagem |
|---|---|---|
| Nome vazio ou maior que 100 | 400 | erro no campo `nome` |
| Nome repetido (ex.: "financeiro" quando existe "Financeiro") | 422 | "Já existe um departamento com este nome." |
| Id inexistente | 404 | "Departamento não encontrado." |
| Inativar o que já está inativo | 422 | "O departamento já está inativo." |

**Efeito de inativar:** o departamento some de `/geral/departamentos` e, por isso, das telas de nova solicitação e de nova alçada. Solicitações antigas continuam mostrando o nome.

---

## Filiais

Unidades da empresa. Definem onde o usuário tem cada módulo e quais solicitações cada comprador vê.

**Campos**

| Campo JSON | Coluna | Regra |
|---|---|---|
| `nome` | `nome` | obrigatório, até 100 caracteres |
| `razaoSocial` | `razao_social` | obrigatório, até 150 caracteres |
| `cnpj` | `cnpj` | obrigatório, CNPJ válido, único; gravado só com os 14 dígitos |
| `emailNf` | `email_nf` | opcional, e-mail válido, até 150 caracteres |
| `endereco` | `endereco` | opcional, até 250 caracteres |

**Mensagens**

| Situação | Status | Mensagem |
|---|---|---|
| CNPJ com dígito verificador errado ou tamanho errado | 400 | "CNPJ inválido." no campo `cnpj` |
| CNPJ de outra filial | 422 | "Já existe uma filial com este CNPJ." |
| Id inexistente | 404 | "Filial não encontrada." |

**Efeito de inativar:** a filial some do cadastro de usuários e das listas do fluxo, e as permissões nela param de valer, porque as consultas de permissão só consideram filiais ativas. **Cuidado:** inativar a filial em que alguém trabalha corta o acesso dessa pessoa às telas daquela filial.

---

## Fornecedores

Empresas (CNPJ) ou pessoas (CPF) que recebem cotações e ordens de compra.

**Campos**

| Campo JSON | Coluna | Regra |
|---|---|---|
| `razaoSocial` | `razao_social` | obrigatório, até 150 caracteres |
| `nomeFantasia` | `nome_fantasia` | opcional, até 150 caracteres; é o nome mostrado nas telas do fluxo quando existe |
| `documento` | `documento` | obrigatório, CPF (11 dígitos) ou CNPJ (14 dígitos) válido, único; gravado só com os dígitos |
| `email` | `email` | opcional, e-mail válido, até 150 caracteres; copiado para a ordem de compra na emissão, como destino do link do fornecedor |
| `telefone` | `telefone` | opcional, com DDD: 10 ou 11 dígitos; gravado só com os dígitos |
| `contato` | `contato` | opcional, até 100 caracteres; também copiado para a ordem de compra na emissão |

**Mensagens**

| Situação | Status | Mensagem |
|---|---|---|
| Documento inválido | 400 | "CPF ou CNPJ inválido." no campo `documento` |
| Telefone com menos de 10 ou mais de 11 dígitos | 400 | "Telefone com DDD: 10 ou 11 dígitos." |
| Documento de outro fornecedor | 422 | "Já existe um fornecedor com este CPF/CNPJ." |
| Id inexistente | 404 | "Fornecedor não encontrado." |

**Quem acessa:** só quem tem o módulo 13. O comprador (`bruno`) **não** acessa o cadastro, só a busca `/geral/fornecedores` usada na cotação.

**Efeito de inativar:** o fornecedor some da busca de cotação, e a API recusa proposta nova com ele ("Fornecedor inexistente ou inativo."). Propostas e ordens já existentes continuam valendo.

---

## Alçadas

Dizem **quem pode aprovar compras, até que valor, em qual departamento e filial**. A regra completa de aprovação está em [Regra de alçada](alcada.md).

**Campos**

| Campo JSON | Coluna | Regra |
|---|---|---|
| `idUsuario` | `id_usuario` | obrigatório; o usuário precisa existir e estar ativo |
| `idDepartamento` | `id_departamento` | obrigatório; precisa existir e estar ativo |
| `idFilial` | `id_filial` | obrigatório; precisa existir e estar ativa |
| `valor` | `valor_alcada` | obrigatório, maior que zero, no máximo 13 dígitos inteiros e 2 casas decimais |

Só pode existir **uma alçada por usuário × departamento × filial**, ativa ou inativa. Na edição (`PUT /alcadas/{id}` com `{"valor": 15000}`) só o valor muda; para trocar o usuário, o departamento ou a filial, inative a alçada e crie outra. A edição grava quem alterou (`alterado_por`) e quando (`data_edicao`).

**Exemplo de resposta**

```json
GET /alcadas/7
{
  "id": 7,
  "idUsuario": 4, "usuario": "Carla Souza",
  "idDepartamento": 1, "departamento": "Tecnologia da Informação",
  "idFilial": 1, "filial": "Matriz Curitiba",
  "valor": 10000.00,
  "ativo": true,
  "dataCriacao": "2026-11-05T10:00:00-03:00",
  "dataEdicao": null
}
```

**`GET /alcadas/apoio`** devolve as opções para a tela: `{"usuarios": [...], "departamentos": [...], "filiais": [...]}`, cada item com `id` e `nome`, só os ativos.

**Mensagens**

| Situação | Status | Mensagem |
|---|---|---|
| Valor zero, negativo, com mais de 2 casas ou grande demais | 400 | erro no campo `valor` |
| Usuário inexistente ou inativo | 422 | "Usuário não encontrado ou inativo." |
| Departamento inexistente ou inativo | 422 | "Departamento não encontrado ou inativo." |
| Filial inexistente ou inativa | 422 | "Filial não encontrada ou inativa." |
| Já existe alçada ativa para o mesmo trio | 422 | "Já existe uma alçada para este usuário, departamento e filial. Edite a existente." |
| Já existe alçada inativa para o mesmo trio | 422 | "Já existe uma alçada inativa para este usuário, departamento e filial. Reative a existente e ajuste o valor." |
| Id inexistente | 404 | "Alçada não encontrada." |

**Efeito imediato no fluxo.** O fluxo lê a alçada na hora em que precisa dela, sem cópia guardada. Por isso:

- **criar ou aumentar** uma alçada faz o usuário aparecer, na hora, entre os aprovadores elegíveis das solicitações daquele departamento e filial;
- **inativar ou diminuir** tira o usuário dos elegíveis **e** impede que ele aprove o que já está pendente com ele ("Sua alçada não cobre R$ … neste departamento e filial."). Reativar ou aumentar o valor libera de novo.

---

## Usuários

Já existia antes dos outros cadastros; está aqui para referência.

- Rotas: as cinco de sempre, mais `GET /usuarios/apoio` (filiais, departamentos, módulos, gestores e cargos para a tela) e `POST /usuarios/{id}/reenviar-acesso`.
- Ao criar, o usuário **não recebe senha**: recebe um e-mail com link para defini-la, válido por 72 horas (ver [Links mágicos](link-magico.md)).
- As permissões vão no próprio cadastro, no campo `permissoes`: uma lista de `{ "idFilial": 1, "idModulo": 3 }`.
- Regras: CPF válido e único, e-mail e login únicos, gestor não pode criar ciclo na hierarquia, ninguém inativa a si mesmo.

---

## Onde está o código de cada cadastro

O padrão é igual nos quatro cadastros novos. Troque `<M>` por `Departamentos`, `Filiais`, `Fornecedores` ou `Alcadas`, e `<E>` por `Departamento`, `Filial`, `Fornecedor` ou `Alcada`:

| O quê | Arquivo |
|---|---|
| Rotas | `src/Omniflow.API/Endpoints/<M>/<M>Endpoints.cs` |
| Commands (criar, editar, situação) | `src/Omniflow.Application/<M>/<E>Commands.cs` |
| Queries (listar, obter, apoio) | `src/Omniflow.Application/<M>/<E>Queries.cs` |
| Normalização e validação | `src/Omniflow.Application/<M>/Regras<E>.cs` |
| DTOs | `src/Omniflow.Application/Dtos/<M>/<E>Dtos.cs` |
| Interface do repositório | `src/Omniflow.Application/Interfaces/<M>/I<M>Repository.cs` |
| SQL | `src/Omniflow.Infrastructure/Data/<M>/<M>Repository.cs` |
| Permissão | `src/Omniflow.Application/Comum/AcessoCadastro.cs` (comum aos quatro) |
| Validação de CPF e CNPJ | `src/Omniflow.Application/Comum/Documentos.cs` |
| Tela | `web/src/app/paginas/<cadastro>/` |
| Testes | `tests/Omniflow.Tests/<M>Tests.cs` |

## Telas

As quatro telas copiam a estrutura da tela de Usuários (`web/src/app/paginas/usuarios`):

- **Topo:** título em maiúsculas e o botão "Novo …".
- **Filtros:** busca por texto e situação (Ativos/Inativos, começando em Ativos).
- **Lista:** tabela leve dentro de um painel `.vidro`; só ela rola. Clicar numa linha abre o registro.
- **Diálogo:** criar e editar no mesmo diálogo (`of-dialogo`), com os erros da API embaixo de cada campo e o botão de ativar ou inativar.

| Tela | Rota | Pasta | Prefixo CSS | Busca por | Filtros extras |
|---|---|---|---|---|---|
| Departamentos | `/cadastros/departamentos` | `paginas/departamentos` | `dep-` | nome | — |
| Filiais | `/cadastros/filiais` | `paginas/filiais` | `fil-` | nome, razão social, CNPJ | — |
| Fornecedores | `/cadastros/fornecedores` | `paginas/fornecedores` | `frn-` | razão social, nome fantasia, contato, CPF/CNPJ | Tipo (PJ/PF) |
| Alçadas | `/cadastros/alcadas` | `paginas/alcadas` | `alc-` | usuário, departamento, filial | Filial, Departamento |

**Detalhes que não são óbvios:**

- **Busca por documento:** a busca tira a máscara do que foi digitado (`digitos`) e só compara com o CPF/CNPJ quando sobram 3 dígitos ou mais. Assim, digitar "22.333" encontra o CNPJ `22333444000181`.
- **Envio para a API:** CNPJ, CPF e telefone saem da tela só com dígitos (`digitos(...)`). A máscara é só para mostrar.
- **Alçadas, edição:** ao abrir uma alçada existente, aprovador, departamento e filial aparecem como texto fixo (`dl.alc-escopo`) e só o valor pode mudar. Para trocar o trio, inative a alçada e crie outra. O campo de valor começa vazio na criação (controle `number | null`).
- **Alçadas, apoio:** os campos de seleção vêm de `GET /alcadas/apoio` (só ativos), carregado junto com a lista.
- **Celular (até 700 px):** a tabela vira cartões. Em alçadas, cada cartão mostra o aprovador e o selo na primeira linha, e departamento/filial e o valor na segunda.
- **Quem vê o quê:** as quatro rotas ficam dentro da área logada, como Usuários, sem guarda por módulo no Angular. O menu só mostra o item para quem tem o módulo (11 a 14), porque o menu vem de `ger_modulo`. Se alguém digitar a URL sem ter o módulo, a API responde 403 ("Você não tem acesso ao cadastro de …") e a tela mostra o aviso.

As máscaras de CNPJ e CPF ficam em `web/src/app/shared/formatos.ts` (`formatarCnpj`, `formatarDocumento`), e os tipos das respostas em `web/src/app/core/modelos.ts`.

**Problemas conhecidos (não são destas telas):** o aviso "Ilha" aparece atrás do fundo escuro do diálogo nativo (`<dialog>`), em todas as telas, incluindo Usuários.
