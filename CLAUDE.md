# Padrão de telas — regras para qualquer stack

Contexto consolidado do que decidimos (CRM Balcão, Compras, Dashboards).
Vale independente da linguagem/framework. Onde aparece algo específico, está marcado como **[ref. ExtensorWeb]** só para consulta.

---

## 0. Identidade Omniflow (substitui a paleta, o título e o tema da seção 1)

Decidido em 03/11/2026 a partir da logo (`docs/marca/`). Layout, código e entrega continuam valendo como abaixo.

| Token | Uso | Claro (padrão) | Escuro |
|---|---|---|---|
| `--marca-ciano` | só na logo ("Flow" e felino) | `#55D8F2` | `#55D8F2` |
| `--marca-menta` | detalhe da marca | `#6FE6C1` | `#5EE3B4` |
| `--marca-lavanda` | detalhe da marca, selo "em aprovação" (fundo suave) | `#C3A6F7` | `#C3A6F7` |
| `--acao` | link, texto de ação, título da página | `#2B6B78` | `#8DB8C2` |
| `--primario` | fundo do botão principal (texto `--primario-texto`: branco no claro, `#16191C` no escuro) | `#2B6B78` | `#86B2BC` |
| `--tinta` | texto principal (grafite da logo) | `#2A2F33` | `#D5DADE` |
| `--tinta-2` | texto secundário | `#5D666E` | `#979FA6` |
| `--fundo` | fundo da página (liso, sem manchas) | `#F1F3F5` | `#1D2023` |
| `--superficie-solida` | painéis, cartões, diálogos (sem vidro fosco) | `#FCFCFD` | `#24282C` |
| `--borda` | borda neutra de 1px | `rgba(42,47,51,.09)` | `rgba(255,255,255,.08)` |
| `--sucesso` | concluído / recebido (somente) | `#13805E` | `#86C2A8` |
| `--erro` | erro / atraso / reprovado (somente) | `#C2374B` | `#E08B95` |
| `--atencao` | prazo vencendo (hoje/amanhã), prioridade Alta | `#8A5A00` (fundo `#FBF1DC`) | `#D2B074` (fundo `#2E2A22`) |
| `--lavanda-forte` | texto do selo "em aprovação" | `#6B4FC7` | `#B9AADD` |

- **Tons suaves (revisto 10/11/2026):** claro sem branco puro e escuro em grafite neutro, sem azulado forte; destaque só no necessário.
- **Tema claro é o padrão**; o escuro entra pela classe `.dark` no `<html>`. Escrever a cor clara primeiro e sobrescrever no escuro. Toda tela funciona nos dois.
- **Visual calmo (decidido 03/11/2026):** nada de brilho (glow/bloom), neon, vidro fosco ou manchas coloridas no fundo; sombra só `--sombra`, suave. Botão principal sólido em `--primario`. As cores neon da marca ficam só na logo.
- **Gradiente ciano → menta → lavanda só na logo e no carregamento de marca.** Nunca em botão, campo, texto, tabela ou selo.
- **Movimento no Omniflow (revisto 08/11/2026, a partir do CRM e do Blazor Blueprint):** cores mudam em .15s; clique com leve encolhimento (escala .96, .985 em itens grandes, volta com leve quique; `shared/interacoes.ts`, vale para botões, links, abas e cards); menus, calendário e prévias surgem com fade e escala .96 em .15s; destaque que desliza entre abas (.2s); seções que recolhem animando a altura; balão de dica (250 ms, substitui o `title` nativo; `data-dica` com título na 1ª linha e `data-dica-data` para o mini calendário); prévia de registro ao passar o mouse (650 ms); Ctrl+B recolhe o menu. Seguem valendo o **carregamento de marca** e os efeitos das telas de acesso (abertura, transições, cursor animado medido por um campo-régua com field-sizing, fumaça). Tudo vira fade ou some com `prefers-reduced-motion`.
- **Avisos:** no canto direito (abaixo da barra do topo), com pausa ao passar o mouse e ação opcional ("Desfazer"). Modelo **Cartão** (escolhido em 08/11/2026 no laboratório `/lab/avisos`). Ficam acima de diálogos e painéis abertos: a área é um `popover` que entra no diálogo modal do topo enquanto ele estiver aberto (o modal bloqueia cliques fora dele). Ícones de situação sólidos (`check-cheio`, `alerta-cheio`, `info-cheio` em `shared/icone.ts`: círculo na cor da situação com o símbolo vazado), sem quadrado de fundo; vale também para o alerta do card da solicitação.
- **Front (Angular, pasta `web/`):** sem biblioteca de UI. Tokens e classes base em `src/styles.css` (`.btn`, `.btn-primario`, `.campo`, `.selo-*`, `.vidro`, `.titulo-pagina`); processos (criar, editar, aprovar, cancelar) em **diálogo centralizado** (`shared/dialogo.ts`; `[largo]` para comparações, `[amplo]` para assistentes em etapas); **ver um registro (card) em painel lateral**, como no CRM (`shared/painel.ts`: desliza da direita, botões na borda para fechar, copiar link e tela cheia, Esc e clique fora fecham, link direto `?sc=id`); avisos Ilha em `core/avisos.ts`. Tela de referência: `paginas/solicitacoes`. CSS de cada tela no próprio componente, com prefixo de 3 letras (`sol-`, `shl-`, `ent-`).
- **Listas (padrão Extensor, decidido 08/11/2026):** `of-cabecalho` (eyebrow do grupo, título, estrela de atalho e ações), `of-abas` com contador (a aba de destaque só aparece com itens), busca e chips à direita, tabela com cabeçalho fixo e `of-paginacao` ("1–25 de N", seletor 25/50/100, páginas à direita) no rodapé do painel. Componentes em `shared/cabecalho.ts` e `shared/lista.ts`.
- **Sem rolagem:** nenhuma tela rola a página; listas usam a paginação **Auto** (padrão do seletor), que mede a área e mostra só as linhas que cabem (`ofLinhasQueCabem` em `shared/lista.ts`). Painéis e detalhes rolam só por dentro das colunas.
- **Card da solicitação (modelo CRM):** cabeçalho com código, situação, valor e ações (principal + menu ⋯); barra de etapas em setas; alerta com a ação; coluna de informações com seções que recolhem e largura ajustável pelo divisor (lembrado no navegador); abas Resumo, Propostas e Histórico; a **Conversa** abre num painel empilhado por cima do card (chat interno: `cmp_solicitacao_mensagem` + `cmp_solicitacao_leitura`, quem vê a solicitação conversa, atualiza a cada 8 s, contador de não lidas na lista e no quadro). Solicitações tem **Lista | Quadro** (cards por etapa, como o kanban do CRM). O mesmo card tem **modo aprovador** (`[decisao]`): Aprovar e Reprovar no lugar das ações do solicitante, e a seção "Rota de aprovação" mostra cada envio, quem decidiu e quando foi como superior. Tela `/aprovacoes` (e `/aprovacoes/:sc`, link das notificações): abas "Aguardando você", "Escolhido como aprovador" e "Como superior", aprovação rápida na linha e reprovação com justificativa obrigatória.
- **Início personalizável (como o "Meu dia" do CRM, 08/11/2026):** saudação e grade de 12 colunas com blocos do catálogo `paginas/inicio/catalogo.ts` (números, listas e gráficos de compras); "Adicionar elemento" abre o catálogo em painel, a alça arrasta, ⋯ muda largura/altura ou remove (com Desfazer); o layout fica salvo por usuário na preferência `inicio.v1`; "Minhas | Todas que vejo" quando a pessoa vê solicitações de outros.
- **Fonte (revisto 15/11/2026):** só Inter (Roboto e Sistema como opção em Aparência); a JetBrains Mono saiu do sistema. Valores, datas e contagens com algarismos alinhados (`.num`, `tabular-nums`; tabelas já vêm assim); códigos (SC-000019, nº da OC, CPF/CNPJ) com `.codigo` (Inter com algarismos alinhados).
- **Diálogos grandes:** detalhe de registro e cadastro em etapas usam `<of-dialogo [amplo]="true">` (até 1240×860, tela cheia no celular). Detalhe no modelo do cartão do CRM (`paginas/solicitacoes/detalhe-solicitacao`): cabeçalho com código, situação e valor; barra de etapas em setas; alerta com a ação; informações à esquerda; abas Resumo/Propostas/Histórico à direita. Novo usuário e Nova solicitação seguem esse assistente. Ordem de compra abre como comprovante em diálogo amplo (`features/ordens/comprovante-ordem`, modelo da OC do Extensor): ações no topo do diálogo (Revisar, Enviar e-mail, Enviar WhatsApp com o telefone do fornecedor, Imprimir em A4), faixa de situação com fornecedor e valor total, itens (subtotal só com frete ou desconto), "Dados da compra" e "Histórico" que abrem, Aprovação e Contato do fornecedor ao lado; cada dado aparece uma vez só; depois de imprimir, ao fechar pergunta "A OC já foi entregue ao fornecedor?" (envio manual). `of-dialogo` aceita botões no topo com `acoes`. Alçadas como no Extensor: o aprovador abre "Alçadas de X" com faixa (teto, escopo, ativas) e regras que expandem com Excluir (confirmação de impacto, DELETE /alcadas/{id}), Inativar/Ativar, Replicar (nova com molde) e Editar alçada (aprovador e escopo fixos, muda limite e situação, revisão "de → para"); diálogos em seções de uma coluna, sem numeração. Sem subtítulo que repete o título. Cadastro em etapas no modelo do assistente da OC do Extensor: etapas numeradas com ✓, validação por etapa com resumo "Falta…", revisão no fim, rodapé "Etapa N de M".
- **Menu lateral (revisto 10/11/2026, como no Extensor):** encostado na borda da tela, arredondado só do lado do conteúdo; no topo "Buscar tela" (Ctrl K, `layout/busca-tela.ts`) e "Personalizar menu" (arrastar pela alça para reordenar, olho para ocultar, "Restaurar padrão"; preferência `menu.v1`). Menu lateral (estilo Bitrix, 08/11/2026):** recolhido por padrão (só ícones); abre por cima da tela ao passar o mouse; sem botão de fixar: o comportamento (sempre aberto ou abre ao passar o mouse) fica em Configurações › Aparência, Ctrl+B alterna; os grupos (Compras, Cadastros) e as pastas recolhem no clique, inclusive o da tela atual (decidido 03/12/2026); abrem sozinhos ao entrar numa tela deles ou ao recarregar a página. Sem dica (`title`) nos itens: o rótulo já aparece ao abrir.
- **Painéis empilhados:** o que se abre de dentro de um card (ex.: Conversa) vem num segundo `of-painel` `[estreito]` `[voltar]` por cima, com o card escurecido e deslocado atrás; Esc ou a seta voltam um nível.
- **Filtros (padrão Extensor):** chips com `icone` e `dica`; botão "Filtrar"/"Mais filtros" com contador; menu "Na barra"/"No menu" com ícone, nome e valor; "Personalizar" com + e × e "Redefinir". `of-barra-filtros` com `chave` envolve os `of-filtro-chip` (cada um com `chave`; `[padrao]="false"` começa no menu). O botão de ajustes mostra "Na barra / No menu" e "Personalizar" (fixar, tirar, Redefinir), salvo por usuário em `ger_usuario_preferencia` (`/preferencias/{chave}`, serviço `core/preferencias.ts`). Situação (ativos/inativos) vai em abas com contador, nunca em chip com valor padrão; "Limpar" só aparece com busca ou filtro ativo.
- **Diálogos de cadastro:** `of-dialogo` com `subtitulo`, `selo` (código, CNPJ, login), `modo` (Cadastro/Edição) e `[obrigatorios]`; seções `.form-secao` numeradas (`.form-indice`) em grade de 6 colunas (`.fg-1` a `.fg-6`); `.campo.obrigatorio` põe o *; prévia ao lado quando o dado vai para um documento (filial na OC, fornecedor nas cotações); botão principal com ✓ e verbo ("Criar filial", "Salvar alterações"). Endereço: `of-campos-endereco` (o CEP preenche pelo ViaCEP). Pessoa: `of-busca-pessoa` (digitar para buscar, lista de `/geral/usuarios`). Itens da solicitação: linha compacta (descrição, qtd., un.) com "+ Especificação", "Link do produto" e "Foto de exemplo" (JPEG até 1024 px no próprio item, colunas  e  em , script 08); o card mostra miniatura (amplia ao clicar) e "Ver produto". Listas que abrem dentro de diálogos (, ) usam posição fixa para não serem cortadas. Itens da solicitação: linha compacta (descrição, qtd., un.) com "+ Especificação", "Link do produto" e "Foto de exemplo" (JPEG até 1024 px no próprio item, colunas `link` e `imagem` em `cmp_solicitacao_item`, script 08); o card mostra miniatura (amplia ao clicar) e "Ver produto". Listas que abrem dentro de diálogos (`of-busca-pessoa`, `of-campo-selecao`) usam posição fixa para não serem cortadas. Escolha de vários itens (departamentos, filiais): `of-campo-selecao` (modelo `CampoSelecao` do Extensor: digitar para buscar e marcar, "Selecionar todos", resumo com Revisar), nunca a lista inteira de caixas na tela.
- **Conta:** menu do usuário com foto (recorte em círculo, 256 px JPEG, `PUT /perfil/foto`), cargo, lotação, e-mail e telefone; "Meu perfil" e "Configurações" abrem o diálogo `layout/configuracoes` (modelo do Extensor: navegação à esquerda com Geral, Conta, Segurança, Aparência, Ajuda e "Sobre o Omniflow"; sem tela própria). Geral guarda a página inicial (`geral.inicial`); Segurança troca a senha pela atual ou por link no e-mail; Aparência (como no Extensor, `core/aparencia.ts`, salva no navegador): tema Sistema/Claro/Escuro, posição do menu, comportamento do menu, tamanho do texto (zoom; posicionar popups com `caixaSemZoom`/`telaSemZoom`), fonte, menu compacto, vários grupos abertos, reduzir animações e Restaurar.
- **Exportar:** `<of-exportar>` (`shared/exportar.ts`) com Excel, PDF e CSV da visão atual, gerados no navegador (write-excel-file, jsPDF + autotable, carregados só no clique). PDF e Excel saem com a marca (PDF: símbolo + OmniFlow, título, "Gerado em… por…", rodapé com página X de Y; Excel: cabeçalho da marca e valores em R$ numéricos, colunas com "R$", "Total" ou "Valor" no nome); CSV só com dados.
- **Título da página:** Inter 22px semibold, sem maiúsculas, cor `--acao`.
- Cores permitidas: só as desta tabela. Continua proibido "uma cor por usuário", visual carnavalesco e faixa colorida na lateral.
- Contrastes conferidos (WCAG AA, mínimo 4,5): todos os pares texto/fundo acima ficam entre 4,9 e 15,7.

---

## 1. Identidade visual (no Omniflow vale a seção 0)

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
  - Omniflow: os testes de integração recriam o banco `omniflow_testes` a partir de `database/init` a cada execução (`ApiFixture`) e nunca gravam no banco `omniflow` de desenvolvimento.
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
