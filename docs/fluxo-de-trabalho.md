# Fluxo de trabalho no git

## Branches

| Branch | Dono | Uso |
|---|---|---|
| `main` | time | versão estável; só recebe código por PR |
| `develop_asaaf` | Gabriel Asaaf | desenvolvimento dos cadastros, seed e documentação |
| `feat/*` | cada pessoa | funcionalidades em andamento dos colegas |

O PR de `develop_asaaf` para `main` só é aberto quando o desenvolvimento estiver avançado, e por decisão do dono da branch.

## Regras

1. **Commit por fatia.** Cada cadastro (ou parte coerente) vira um commit, com `dotnet test` verde. Mensagem em português, dizendo o que mudou, por exemplo: "Fatia de cadastro de filiais".
2. **Adicione só os arquivos da fatia** (`git add <arquivos>`), nunca `git add .` sem conferir o `git status`.
3. **Nada de `git push` sem combinar.** O trabalho fica local até o dono da branch mandar publicar.
4. **Mudou um script de `database/init/`?** Escreva na mensagem do commit que é preciso rodar `docker compose down -v` e `docker compose up -d`.
5. **Sem comentários no código.** A explicação vai na mensagem do commit, no PR ou nesta pasta `docs/`.
6. O PR leva **só código** (sem anotações soltas). Confira o diff antes de abrir.

## Sincronização automática da `develop_asaaf`

Para a `develop_asaaf` não ficar para trás, uma tarefa agendada do Windows traz, de hora em hora, os commits novos das outras branches do GitHub.

| Item | Valor |
|---|---|
| Tarefa | "Omniflow sync develop_asaaf" (Agendador de Tarefas do Windows) |
| Script | `C:\Users\psexi\Scripts\sync-develop-asaaf.ps1` (fora do repositório) |
| Log | `C:\Users\psexi\Scripts\sync-develop-asaaf.log` |
| Frequência | a cada hora |

O que o script faz, em ordem:

1. `git fetch --prune` para ver o que há de novo no GitHub.
2. **Não mexe em nada** se a pasta tiver alterações não salvas em commit ou se o git estiver fora de uma branch. Ele só registra no log e tenta na próxima hora.
3. Muda para a `develop_asaaf`, se precisar.
4. Para cada branch remota (`origin/*`) que tenha commits que a `develop_asaaf` não tem, faz `git merge --no-edit`.
5. Se der **conflito**, desfaz aquele merge (`git merge --abort`), registra no log e segue para a próxima branch. O conflito precisa ser resolvido à mão.
6. Volta para a branch em que você estava.

**O script nunca faz push.** Os merges ficam só na sua máquina.

### Ver o que aconteceu

```powershell
Get-Content C:\Users\psexi\Scripts\sync-develop-asaaf.log -Tail 30
```

### Rodar agora, sem esperar a próxima hora

```powershell
Start-ScheduledTask -TaskName "Omniflow sync develop_asaaf"
```

### Resolver um conflito registrado no log

```bash
git switch develop_asaaf
```

```bash
git merge origin/<branch-do-log>
```

Resolva os arquivos marcados, rode `dotnet test`, depois `git add` nos arquivos resolvidos e `git commit`.

### Pausar a sincronização

```powershell
Disable-ScheduledTask -TaskName "Omniflow sync develop_asaaf"
```

Para voltar: `Enable-ScheduledTask` com o mesmo nome.
