# Backlog de correções

Problemas encontrados em 04/11/2026, durante a validação das telas de cadastro. Nenhum deles foi causado pelas fatias de cadastro, e nenhum foi corrigido ainda.

| # | Problema | Gravidade | Responsável | Prazo sugerido |
|---|---|---|---|---|
| 1 | Os formulários de acesso recarregam a página em vez de enviar (o login não funciona) | **Crítica** | Gabriel de Souza Pereira | 05/11 |
| 2 | O aviso "Ilha" fica atrás do fundo escuro dos diálogos | Alta | Gabriel de Souza Pereira | 07/11 |
| 3 | Na tela de Usuários, as linhas divisórias da tabela ficam quebradas | Média | Gabriel de Souza Pereira | 07/11 |

O responsável segue o `Plano-Omniflow-Time.md`: a base do Angular (login, avisos, diálogo) e a tela de Usuários são do Gabriel de Souza.

---

## 1. Formulários de acesso recarregam a página (login não funciona)

**Gravidade:** crítica. Ninguém entra no sistema pela tela, e isso bloqueia a demonstração.
**Responsável:** Gabriel de Souza Pereira (autor das telas de acesso, commit `7e8a01b`).

**O que acontece**

1. Abra `http://localhost:4200/entrar`.
2. Digite `admin` e a senha do README, depois clique em "Entrar".
3. A página recarrega, os campos voltam vazios e nenhuma chamada a `/api/auth/login` aparece na aba Rede do navegador.

**Por que acontece**

O formulário usa `(ngSubmit)="entrar()"`, mas o componente não importa `FormsModule`. O evento `ngSubmit` só existe quando a diretiva `NgForm` (do `FormsModule`) está ativa no `<form>`. Sem ela, o Angular não intercepta o envio: o navegador faz o envio nativo do HTML, que recarrega a página, e o método `entrar()` nunca roda.

O mesmo problema existe em **cinco** arquivos:

| Arquivo | Tela |
|---|---|
| `web/src/app/paginas/acesso/entrar.ts` (linha 13, `imports`) | Login |
| `web/src/app/paginas/acesso/esqueci-senha.ts` | Esqueci minha senha |
| `web/src/app/paginas/acesso/redefinir-senha.ts` | Definir ou redefinir senha pelo link do e-mail |
| `web/src/app/paginas/acesso/alterar-senha-acesso.ts` | Alterar senha (fora do login) |
| `web/src/app/layout/alterar-senha.ts` | Alterar senha (dentro do sistema) |

As telas que usam `ReactiveFormsModule` com `[formGroup]` (usuários, solicitações e os quatro cadastros) não têm o problema, porque a diretiva `FormGroupDirective` também emite `ngSubmit`.

**Como corrigir**

Em cada um dos cinco arquivos, acrescentar `FormsModule` aos `imports` do componente:

```ts
import { FormsModule } from '@angular/forms';

imports: [FormsModule, RouterLink, TelaAcesso, CampoAcesso, Marca, Icone, Carregando],
```

Os campos usam signals (`[(valor)]`), e não `ngModel`. Por isso o `FormsModule` serve só para o `<form>` ganhar a diretiva `NgForm`, que chama `preventDefault()` e emite `ngSubmit`. Não é preciso mudar mais nada.

**Como saber que está pronto**

- [ ] Login com `admin` entra e abre `/solicitacoes`.
- [ ] Senha errada mostra o aviso de erro, sem recarregar a página.
- [ ] Apertar Enter no campo de senha também envia.
- [ ] "Esqueci minha senha" manda o e-mail (conferir no Mailpit, `http://localhost:8025`).
- [ ] O link do e-mail abre a tela de definir senha, e a senha nova funciona no login.
- [ ] "Alterar senha", dentro e fora do sistema, troca a senha.

---

## 2. Aviso "Ilha" fica atrás do fundo escuro dos diálogos

**Gravidade:** alta. Com um diálogo aberto, a pessoa não consegue ler a mensagem de erro da API, por exemplo "Já existe uma alçada para este usuário…" ou "CNPJ já cadastrado". Afeta todas as telas que salvam por diálogo: usuários, solicitações, os quatro cadastros e as telas do comprador do Alex.
**Responsável:** Gabriel de Souza Pereira (autor de `shared/avisos-ilha.ts` e `shared/dialogo.ts`, commit `f3f7959`). O Alex Morauer confere nas telas dele depois da correção.

**O que acontece**

1. Entre como `admin` e abra Cadastros → Alçadas.
2. Clique em "Nova alçada" e escolha um trio (usuário, departamento e filial) que já tem alçada.
3. Clique em "Salvar".
4. O aviso de erro aparece no topo, mas **atrás** do fundo escurecido do diálogo: fica apagado, desfocado e não dá para clicar no "×".

**Por que acontece**

O diálogo abre com `showModal()` (`web/src/app/shared/dialogo.ts`, linha 45). Um `<dialog>` modal vai para a **camada superior** (*top layer*) do navegador, que fica acima de qualquer `z-index`. O aviso usa `position: fixed; z-index: 1000` (`web/src/app/shared/avisos-ilha.ts`, linha 21), então nenhum valor de `z-index` consegue passar por cima do diálogo.

**Como corrigir**

Colocar o aviso também na camada superior, com a API de *popover* do HTML:

1. No elemento `.ilh-area`, acrescentar o atributo `popover="manual"`.
2. Sempre que um aviso novo entrar na lista, chamar `hidePopover()` e depois `showPopover()` no elemento. O que entra por último na camada superior fica por cima, então o aviso passa à frente do diálogo que já estava aberto.
3. Zerar os estilos padrão do popover em `.ilh-area` (`margin`, `padding`, `border`, `background`, `overflow: visible`, `inset: auto`), mantendo a posição atual (`top: 14px`, centralizado).
4. Quando a lista ficar vazia, chamar `hidePopover()`.

Não usar `z-index` maior: isso não resolve, por causa da camada superior.

**Como saber que está pronto**

- [ ] O passo a passo acima mostra o aviso nítido, por cima do fundo do diálogo.
- [ ] O "×" do aviso funciona com o diálogo aberto, e o diálogo continua aberto depois.
- [ ] Sem diálogo aberto, o aviso continua igual ao de hoje (posição, animação e anel de tempo).
- [ ] Esc continua fechando o diálogo.
- [ ] Conferido nos temas claro e escuro, em 1366 e 390 px.

---

## 3. Linhas divisórias quebradas na tabela de Usuários

**Gravidade:** média. É só visual, mas é a primeira tela de cadastro que aparece no menu.
**Responsável:** Gabriel de Souza Pereira (autor de `paginas/usuarios`, commit `597ba58`).

**O que acontece**

1. Entre como `admin` e abra Cadastros → Usuários, numa tela de até 1366 px de largura.
2. Quando o cargo ocupa duas linhas ou mais (por exemplo "Analista de suporte / Tecnologia da Informação"), a linha divisória embaixo da coluna "Usuário" fica mais alta que a das outras colunas. A borda da tabela aparece em "degraus".

**Por que acontece**

A célula `<td class="usr-c-usuario">` recebe `display: flex` (`web/src/app/paginas/usuarios/usuarios.css`, linha 17). Uma célula com `display: flex` deixa de ser célula de tabela (`display: table-cell`): o navegador cria uma célula anônima em volta dela, e o `<td>` não estica até a altura da linha. A borda de baixo do `<td>` fica onde o conteúdo dele termina, e não no fim da linha.

O mesmo defeito existia na tela de Alçadas e já foi corrigido lá (commit "Linhas da tabela de alçadas"), que pode servir de modelo.

**Como corrigir**

1. Em `usuarios.html`, colocar o avatar e o nome dentro de um `<div class="usr-pessoa">` dentro do `<td class="usr-c-usuario">`.
2. Em `usuarios.css`, trocar `.usr-c-usuario { display: flex; … }` por `.usr-pessoa { display: flex; align-items: center; gap: 10px; }`.
3. Manter `.usr-c-usuario { grid-area: usuario; }` no bloco do celular, porque ele continua valendo para o `<td>`.

Opcional, para os textos não quebrarem em três linhas quando o menu lateral está aberto: trocar o `@media (max-width: …)` que transforma a tabela em cartões por `@container`, com `container-type: inline-size` em `.usr-lista`. Assim a troca depende da largura da lista, e não da janela. É o que a tela de Alçadas faz.

**Como saber que está pronto**

- [ ] Em 1366 e 1920 px, todas as linhas divisórias são retas, de ponta a ponta.
- [ ] Em 390 px, os cartões continuam iguais aos de hoje.
- [ ] Conferido nos temas claro e escuro.
