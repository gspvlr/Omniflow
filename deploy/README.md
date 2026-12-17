# Deploy do Omniflow em VM única (MVP)

Arquitetura de produção (100% dentro do plano gratuito Oracle Always Free + Cloudflare):

- **Entrada:** Cloudflare Tunnel (`cloudflared`) na rede `borda` (`172.30.0.0/24`) apontando para `http://web:80`. Nenhuma porta HTTP/HTTPS aberta no firewall da VM (apenas porta `22` com chave SSH).
- **Aplicação:** `web` (nginx, IP fixo `172.30.0.10` na `borda`, também na `interna`), `api` (.NET 10, usuário não-root, confia em `Proxy__RedesConfiaveis=172.31.0.0/24`) e `db` (PostgreSQL 17) na rede `interna` (`172.31.0.0/24`).
- **Migrações:** executadas pelo serviço `migrar` (`--migrar`) usando a mesma imagem da API antes de subir `api`.

## 1. Primeiro deploy (na VM)

1. Copie ou clone o repositório para `/opt/omniflow/app` (branch de entrega).
2. Crie o `.env` fora do git com permissão restrita:
   ```bash
   cp /opt/omniflow/app/deploy/.env.exemplo /opt/omniflow/.env
   chmod 600 /opt/omniflow/.env
   ```
3. Gere segredos fortes e preencha `/opt/omniflow/.env`:
   ```bash
   openssl rand -base64 32
   openssl rand -base64 48
   ```
4. No painel do Cloudflare (Zero Trust → Networks → Tunnels), crie um túnel **sem adicionar rota pública ainda** e cole o `TUNNEL_TOKEN` em `CLOUDFLARE_TUNNEL_TOKEN` no `.env`.
5. Suba o sistema (build nativo ARM na VM + migrações + validação de `/api/saude`):
   ```bash
   sudo /opt/omniflow/app/deploy/atualizar.sh
   ```

## 2. Proteção inicial antes de publicar o domínio (Passo 4.5a)

Como os seeds de demonstração (`02/03/04/18`) rodam em bancos novos (decisão D3), **não publique `omniflow.com.de` no túnel antes deste passo**:

1. Do seu computador, abra um túnel SSH preso ao `127.0.0.1` apontando para o container `web`:
   ```bash
   ssh -L 127.0.0.1:8080:172.30.0.10:80 omniflow-vm
   ```
2. Acesse `http://localhost:8080`, entre como `admin` e, pela tela de **Usuários**:
   - crie o administrador real (ou troque a senha do `admin`);
   - inative ou troque as senhas das contas de demonstração que não forem usadas na apresentação.
3. Confirme na VM (somente leitura) que nenhum usuário ativo ficou com o hash padrão dos seeds:
   ```bash
   sudo docker exec omniflow-db psql -U omniflow -d omniflow -c \
     "SELECT count(*) FROM omniflow.ger_usuario WHERE ativo AND senha_hash LIKE 'PBKDF2-SHA256\$100000\$VLN53KHYSgYwwnO+ItuV6Q==%';"
   ```
4. Tente entrar com a senha padrão no `admin` antigo e em uma conta inativada e confirme recusa (`401`).
5. Só então publique o hostname `omniflow.com.de` → `http://web:80` no túnel do Cloudflare.

## 3. Atualizar versão

- **Build local na VM:**
  ```bash
  cd /opt/omniflow/app && git pull && sudo ./deploy/atualizar.sh
  ```
- **Por imagem de registro (GHCR, quando o CI/CD estiver ativo):**
  ```bash
  sudo /opt/omniflow/app/deploy/atualizar.sh --pull sha-1234567
  ```

## 4. Backup e restauração

- Agende no cron do root (`sudo crontab -e`) para rodar às 03:00:
  ```cron
  0 3 * * * /opt/omniflow/app/deploy/backup.sh >> /var/log/omniflow-backup.log 2>&1
  ```
- Para restaurar um backup (testar antes em um banco temporário):
  ```bash
  sudo docker cp /opt/omniflow/backups/diario/omniflow-AAAAMMDD-HHMMSS.dump omniflow-db:/tmp/restore.dump
  sudo docker exec omniflow-db pg_restore -U omniflow -d omniflow --clean --if-exists /tmp/restore.dump
  sudo docker exec omniflow-db rm /tmp/restore.dump
  ```

## 5. Mudar de VM (portabilidade)

1. Na nova VM Ubuntu, execute `sudo ./deploy/provisionar.sh`.
2. Copie `/opt/omniflow/.env` e o último `.dump` da VM antiga (ou do Cloudflare R2).
3. Clone o código em `/opt/omniflow/app`, suba apenas o banco (`docker compose ... up -d db`), restaure o `.dump` e rode `sudo ./deploy/atualizar.sh`.
4. Como o domínio aponta para o Cloudflare Tunnel, o tráfego migra automaticamente sem mudar DNS nem abrir portas.
