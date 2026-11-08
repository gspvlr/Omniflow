# Padrão de telas Transpotech — regras para qualquer stack

Contexto consolidado do que decidimos no ExtensorWeb (CRM Balcão, Compras, Dashboards).
Vale independente da linguagem/framework. Onde aparece algo específico do ExtensorWeb (Blazor), está marcado como **[ref. ExtensorWeb]** só para consulta.

---

## 0. Identidade Omniflow (substitui a paleta, o título e o tema da seção 1)

Decidido em 03/11/2026 a partir da logo (`docs/marca/`). Layout, código e entrega continuam valendo como abaixo.

| Token | Uso | Claro (padrão) | Escuro |
|---|---|---|---|
| `--marca-ciano` | só na logo ("Flow" e felino) | `#55D8F2` | `#55D8F2` |
| `--marca-menta` | detalhe da marca | `#6FE6C1` | `#5EE3B4` |
| `--marca-lavanda` | detalhe da marca, selo "em aprovação" (fundo suave) | `#C3A6F7` | `#C3A6F7` |
| `--acao` | link, texto de ação, título da página | `#1E6F80` | `#8CCBD8` |
| `--primario` | fundo do botão principal (texto `--primario-texto`: branco no claro, `#12191D` no escuro) | `#1E6F80` | `#8CCBD8` |
| `--tinta` | texto principal (grafite da logo) | `#22272B` | `#DCE3E8` |
| `--tinta-2` | texto secundário | `#5B6670` | `#9AA7B2` |
| `--fundo` | fundo da página (liso, sem manchas) | `#F6F9FB` | `#161C21` |
| `--superficie-solida` | painéis, cartões, diálogos (sem vidro fosco) | `#FFFFFF` | `#1C2329` |
| `--borda` | borda neutra de 1px | `rgba(34,39,43,.10)` | `rgba(255,255,255,.10)` |
| `--sucesso` | concluído / recebido (somente) | `#13805E` | `#7FC8A9` |
| `--erro` | erro / atraso / reprovado (somente) | `#C2374B` | `#E8838F` |
| `--lavanda-forte` | texto do selo "em aprovação" | `#6B4FC7` | `#B9AADD` |

- **Tema claro é o padrão**; o escuro entra pela classe `.dark` no `<html>`. Escrever a cor clara primeiro e sobrescrever no escuro. Toda tela funciona nos dois.
- **Visual calmo (decidido 03/11/2026):** nada de brilho (glow/bloom), neon, vidro fosco ou manchas coloridas no fundo; sombra só `--sombra`, suave. Botão principal sólido em `--primario`. As cores neon da marca ficam só na logo.
- **Gradiente ciano → menta → lavanda só na logo e no carregamento de marca.** Nunca em botão, campo, texto, tabela ou selo.
- **Movimento no Omniflow (aprovado 04/11/2026):** cliques suaves (botão desce 1px, sem brilho), entrada do login em cascata e **carregamento de marca** (`shared/carregando.ts`: linha de batimento cardíaco com o gradiente da marca e o felino pulsando a cada batida). Nas telas de acesso (aprovado 03/11/2026): abertura lenta com desfoque, troca de tema e de tela com transição cruzada (View Transitions), cursor dos campos que desliza com leve atraso e rastro de fumaça nas cores da marca seguindo o mouse (desligado em toque). São as únicas animações em loop permitidas; todas viram fade (ou somem) com `prefers-reduced-motion`.
- **Avisos:** no canto direito (abaixo da barra do topo), com pausa ao passar o mouse e ação opcional ("Desfazer"). O modelo (cartão, faixa ou pílula) é escolhido no laboratório `/lab/avisos`.
- **Front (Angular, pasta `web/`):** sem biblioteca de UI. Tokens e classes base em `src/styles.css` (`.btn`, `.btn-primario`, `.campo`, `.selo-*`, `.vidro`, `.titulo-pagina`); processos sempre em **diálogo centralizado** (`shared/dialogo.ts`, `<dialog>` nativo; `[largo]` para comparações), nunca em painel lateral; avisos Ilha em `core/avisos.ts`. Tela de referência: `paginas/solicitacoes`. CSS de cada tela no próprio componente, com prefixo de 3 letras (`sol-`, `shl-`, `ent-`).
- **Título da página:** JetBrains Mono, maiúsculas, cor `--acao`.
- Cores permitidas: só as desta tabela. Continua proibido "uma cor por usuário", visual carnavalesco e faixa colorida na lateral.
- Contrastes conferidos (WCAG AA, mínimo 4,5): todos os pares texto/fundo acima ficam entre 4,9 e 15,7.

---

## 1. Identidade visual (padrão Transpotech — no Omniflow vale a seção 0)

**Paleta (oficial, sóbria)**
| Uso | Cor |
|---|---|
| Ação / destaque (botão principal, item ativo, última etapa) | `#ED6D05` laranja |
| Neutros e etapas intermediárias | cinzas de `#a3a7aa` → `#454849` |
| Fundo (tema claro) | `#FFFFFF` |
| Erro / atraso (somente) | `#c43c2f` |
| Sucesso / vendida / concluída (somente) | `#3f7d58` |

- Proibido: azul, roxo, rosa, ciano, "uma cor por autor/usuário". Nada de visual "alegre".
- **Sem faixa colorida na lateral esquerda** (border-left grossa ou sombra inset) em cartões, mensagens, linhas de lista. Estado vai em **selo (badge)**, cor do ícone ou fundo suave. Borda neutra de 1px.
- Referência visual: logo seta laranja + "TranspoTech".

**Tema claro e escuro**
- Escuro é o padrão; o claro entra por uma classe (`.light`) no `<html>/<body>`.
- Escrever a cor do escuro primeiro e sobrescrever no claro. Toda tela nova precisa funcionar nos dois.
- [ref. ExtensorWeb] não usar `var(--mud-palette-*)` para tema (MudBlazor fica sempre em claro).

**Tipografia**
- Título da página: fonte mono (JetBrains Mono), MAIÚSCULAS, laranja.
- Números/códigos em fonte mono quando fizer sentido (nº de OC, orçamento, valores em tabela).

**Movimento**
- Padrão: fade curto (~0,2 s) com deslocamento de ~4 px. Curva `cubic-bezier(.22,1,.36,1)`.
- Escala, giro, brilho, quique, loops = rejeitados ("mimimi"). Exceção pontual e aprovada: painel que nasce do botão (ex.: chat flutuante), sempre suave e curto.
- Respeitar `prefers-reduced-motion` (vira só fade).

**Avisos (toasts)**
- Estilo "Ilha": cápsula no topo, com anel de tempo; tem modo claro; tempo por tipo; não reinicia ao trocar de página.

---

## 2. Layout e comportamento da tela

- **Página não rola.** Cabeçalho, filtros e indicadores ficam fixos na altura da tela; só o bloco que cresce (lista, tabela, grade) rola por dentro.
  - Técnica: contêiner com altura da viewport, flex em coluna, `min-height: 0` nos filhos, `overflow-y: auto` só na lista.
  - Ao corrigir algo cortado, nunca liberar a rolagem da página; dar rolagem ao bloco interno.
- **Sem redundância.** Antes de criar, listar o que cada bloco mostra e cortar repetição:
  - nada de subtítulo "N itens · R$ X" se os cartões do topo já mostram;
  - opções de filtro só com o nome (sem contagem);
  - nada de bolinhas coloridas decorativas.
- **Filtros à direita do título.** Campos compactos (outlined + dense).
- **Tabela própria e leve** (não grid pesado) com prefixo de classe de 3 letras por tela (`aos-`, `agn-`, `dme-`…), CSS isolado por tela.
- **Responsivo de verdade**: validar em 1920, 1366 e ~390 px. Componentes que desenham (gráfico, medidor) recalculam no resize, sem texto sobreposto.
- **Abrir coisas no lugar**: preferir painel lateral/flutuante sobre a tela atual a navegar para outra rota (o usuário não perde o que estava fazendo). A rota de tela cheia pode continuar existindo.
- **Decisão de padrão vale para todas as telas.** Se decidir algo numa tela (ex.: nome completo do vendedor), procurar o mesmo dado nas outras telas e alinhar na mesma entrega. Citar no fechamento quais telas foram ajustadas.
- Acessibilidade básica: botões só de ícone com `aria-label`, foco correto em diálogos/painéis, Esc fecha.

---

## 3. Arquitetura e dados

- **A UI nunca acessa banco.** Fatia vertical: Tela → Serviço HTTP → Endpoint da API → Caso de uso (query/command) → Repositório SQL parametrizado.
  - [ref. ExtensorWeb] Page → Service → Carter → MediatR → Dapper/Oracle.
- Módulo novo nasce como fatia nas mesmas camadas, com o mesmo nome em todas.
- **Menu e permissão são dados**, não código (tabela de módulos + permissão por usuário/filial/módulo). Id do módulo igual no banco e no enum da UI.
- **Bancos**
  - Produção: **somente SELECT, jamais escrever** (por ninguém, sem exceção).
  - Teste (DBTESTE): pode escrever sem aprovação prévia; cuidado redobrado no schema do ERP (CNP/Apollo).
  - Script de banco gerado vira `.sql` + `.md` com data no vault (`Projetos\<Projeto>\SQL\`), e reporta-se o resultado com números.
  - Arquivo de config versionado aponta para produção; o de desenvolvimento (fora do git) redireciona para teste — conferir antes de subir.
- **Regra de negócio vem do sistema, não da imaginação.** Conferir no código/ERP antes de implementar ou gerar dado de teste; se precisar extrapolar, dizer o que foi extrapolado.
- **Uma regra, um lugar.** Cálculo compartilhado (ex.: rentabilidade) mora num único ponto e todas as telas usam.

**Regras de negócio já fechadas (CRM/Comercial)**
- Rentabilidade = (venda do item − ICMS − PIS − COFINS − custo médio − frete) ÷ venda do item, 2 casas — igual à "Rentabilidade Fórmula" do Apollo. Nunca margem "só custo".
- Orçamento balcão no Apollo: situação 0/1 aberto, 8 perdido, 9 faturado. Sincronização a cada 10 min; faturado vira Vendida, cancelado vira Perdida; faturado antes de virar negociação já nasce Vendida.
- Metas por filial/mês lançadas pelo gerente da filial (ou admin); gerente só vê as filiais dele.
- Pendentes de aprovação (D1–D8): faturamento oficial por NF/data de emissão, conversão × fechamento com nomes claros, inativo = 365 dias por cliente com faixas, meta por vendedor.

---

## 4. Código

- **Nenhum comentário no código** (`//`, `/* */`, doc comments, comentários de template/HTML/CSS). Explicação vai no chat ou no commit.
- Seguir o estilo do arquivo vizinho (nomes, idioma pt-BR, densidade).
- Reaproveitar o que já existe (componentes, helpers, estilos) antes de criar. Sem abstração/lib nova sem necessidade.
- Código morto/comentado: perguntar se ainda será usado; se não, remover (o git guarda o histórico).

---

## 5. Processo de entrega

1. Ler a tela/fluxo inteiro antes de mexer.
2. Implementar a fatia completa.
3. Compilar sem erros.
4. **Validar visualmente** (screenshot) cada parte mexida, nos temas claro e escuro e nos tamanhos de tela — medir pelo DOM não basta. Corrigir quebra de texto, corte, sobreposição, alinhamento.
5. Commit/push **só quando pedido**.
6. **PR para `develop`, só com código** (sem `.sql`, `.md` de anotação). Conferir o diff antes.
7. Teste local: subir a API de teste **sem os jobs em background** para não duplicar rotinas contra o banco; login de teste só em localhost.
8. Ao fechar: dizer o que foi feito, o que não foi validado e o que ficou pendente.

---

## Referência: ExtensorWeb

Repositório onde este padrão nasceu: `C:\Users\gabriel.p\source\repos\ExtensorWeb` (o `CLAUDE.md` de lá explica stack, camadas, bancos e convenções).

- Solução `ExtensorSolution.sln`: API (ASP.NET Core + Carter + JWT), Application (MediatR), Domain, Infrastructure (Dapper + Oracle), UI (Blazor Server + MudBlazor), BuildingBlocks.
- Fatia vertical por módulo, com o mesmo nome em `Endpoints\`, `Extensor\<Modulo>\{Commands,Queries}`, `Dtos\`, `Interfaces\`, `Models\`, `Data\` e `Pages\Modulos\`.
- Menu e permissão: `extensor.ger_modulo` + `extensor.ger_usuario_revenda_modulo`, com o enum `EModuloPermissao` na UI.
- Bancos: produção `192.168.0.250/Apollo` (só SELECT) e teste `192.168.0.20/DBTESTE`. Os `appsettings.Development.json` (fora do git) apontam para teste.
- Antes de criar algo no Omni, procurar no ExtensorWeb se já existe e reaproveitar o padrão.
