using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Interfaces.Auth;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Auth;

public class AuthRepository(NpgsqlDataSource dataSource, CacheSessoes sessoes) : IAuthRepository
{
    private const string SqlCredencial = """
        SELECT id, nome, email, senha_hash, trocar_senha, carimbo
          FROM ger_usuario
         WHERE ativo
        """;

    public async Task<UsuarioCredencialDto?> ObterCredencialPorLoginOuEmailAsync(string identificacao)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<UsuarioCredencialDto>(
            $"{SqlCredencial} AND (lower(login) = lower(@identificacao) OR lower(email) = lower(@identificacao))", new { identificacao });
    }

    public async Task CriarTokenSenhaAsync(long idUsuario, char finalidade, string tokenHash, DateTime expiraEm)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        await conexao.ExecuteAsync(
            "UPDATE ger_usuario_token SET expira_em = now() WHERE id_usuario = @idUsuario AND usado_em IS NULL AND expira_em > now()",
            new { idUsuario }, transacao);
        await conexao.ExecuteAsync("""
            INSERT INTO ger_usuario_token (id_usuario, finalidade, token_hash, expira_em)
            VALUES (@idUsuario, @finalidade, @tokenHash, @expiraEm)
            """, new { idUsuario, finalidade = finalidade.ToString(), tokenHash, expiraEm }, transacao);
        await transacao.CommitAsync();
    }

    public async Task<TokenSenhaInfo?> ObterTokenSenhaAsync(string tokenHash)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<TokenSenhaInfo>("""
            SELECT t.id, t.id_usuario, u.nome, t.finalidade, t.expira_em, t.usado_em
              FROM ger_usuario_token t
              JOIN ger_usuario u ON u.id = t.id_usuario AND u.ativo
             WHERE t.token_hash = @tokenHash
            """, new { tokenHash });
    }

    public async Task<bool> RedefinirSenhaAsync(long idToken, long idUsuario, string senhaHash, string? ip)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var usado = await conexao.ExecuteAsync("""
            UPDATE ger_usuario_token SET usado_em = now(), ip_uso = @ip
             WHERE id = @idToken AND usado_em IS NULL AND expira_em > now()
            """, new { idToken, ip }, transacao);

        if (usado == 0)
            return false;

        await conexao.ExecuteAsync("""
            UPDATE ger_usuario
               SET senha_hash = @senhaHash, trocar_senha = FALSE, carimbo = gen_random_uuid()
             WHERE id = @idUsuario
            """, new { idUsuario, senhaHash }, transacao);
        await conexao.ExecuteAsync("DELETE FROM ger_login_falha WHERE id_usuario = @idUsuario", new { idUsuario }, transacao);
        await Auditoria.RegistrarAsync(conexao, transacao, "USUARIO", idUsuario, "SENHA_DEFINIDA", idUsuario, null, $"LINK {ip}");
        await transacao.CommitAsync();
        sessoes.Esquecer(idUsuario);
        return true;
    }

    public async Task<UsuarioCredencialDto?> ObterCredencialPorLoginAsync(string login)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<UsuarioCredencialDto>(
            $"{SqlCredencial} AND lower(login) = lower(@login)", new { login });
    }

    public async Task<UsuarioCredencialDto?> ObterCredencialPorIdAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<UsuarioCredencialDto>(
            $"{SqlCredencial} AND id = @idUsuario", new { idUsuario });
    }

    public async Task RegistrarAcessoAsync(long idUsuario, string ip)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("""
            UPDATE ger_usuario SET ultimo_acesso = now() WHERE id = @idUsuario;
            DELETE FROM ger_login_falha WHERE id_usuario = @idUsuario AND ip = @ip;
            """, new { idUsuario, ip });
    }

    public async Task<DateTime?> BloqueadoAteAsync(long idUsuario, string ip)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<DateTime?>(
            "SELECT bloqueado_ate FROM ger_login_falha WHERE id_usuario = @idUsuario AND ip = @ip AND bloqueado_ate > now()",
            new { idUsuario, ip });
    }

    public async Task RegistrarFalhaAsync(long idUsuario, string ip, int limite, TimeSpan bloqueio)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("""
            INSERT INTO ger_login_falha AS f (id_usuario, ip, falhas) VALUES (@idUsuario, @ip, 1)
            ON CONFLICT (id_usuario, ip) DO UPDATE
               SET falhas = CASE WHEN f.falhas + 1 >= @limite THEN 0 ELSE f.falhas + 1 END,
                   bloqueado_ate = CASE WHEN f.falhas + 1 >= @limite THEN now() + @bloqueio ELSE f.bloqueado_ate END
            """, new { idUsuario, ip, limite, bloqueio });
    }

    public async Task<bool> SessaoValidaAsync(long idUsuario, Guid carimbo)
    {
        if (!sessoes.TentarObter(idUsuario, out var atual))
        {
            await using var conexao = await dataSource.OpenConnectionAsync();
            atual = await conexao.ExecuteScalarAsync<Guid?>(
                "SELECT carimbo FROM ger_usuario WHERE id = @idUsuario AND ativo", new { idUsuario });
            sessoes.Guardar(idUsuario, atual);
        }

        return atual == carimbo;
    }

    public async Task<Guid> AlterarSenhaAsync(long idUsuario, string senhaHash)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var carimbo = await conexao.ExecuteScalarAsync<Guid>(
            "UPDATE ger_usuario SET senha_hash = @senhaHash, trocar_senha = FALSE, carimbo = gen_random_uuid() WHERE id = @idUsuario RETURNING carimbo",
            new { idUsuario, senhaHash });
        await conexao.ExecuteAsync("INSERT INTO ger_usuario_evento (id_usuario, tipo) VALUES (@idUsuario, 'SENHA') ON CONFLICT DO NOTHING", new { idUsuario });
        sessoes.Esquecer(idUsuario);
        return carimbo;
    }

    public async Task AtualizarHashSenhaAsync(long idUsuario, string senhaHash)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("UPDATE ger_usuario SET senha_hash = @senhaHash WHERE id = @idUsuario", new { idUsuario, senhaHash });
    }

    public async Task EncerrarSessaoAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("UPDATE ger_usuario SET carimbo = gen_random_uuid() WHERE id = @idUsuario", new { idUsuario });
        sessoes.Esquecer(idUsuario);
    }

    public async Task<UsuarioLogadoDto?> ObterUsuarioLogadoAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var usuario = await conexao.QueryFirstOrDefaultAsync<UsuarioLogadoDto>("""
            SELECT id, nome, email, login, trocar_senha, id_departamento, id_filial, foto
              FROM ger_usuario
             WHERE id = @idUsuario AND ativo
            """, new { idUsuario });

        if (usuario is null)
            return null;

        usuario.Permissoes = (await conexao.QueryAsync<PermissaoDto>("""
            SELECT um.id_filial, f.nome AS filial, m.id AS id_modulo, m.descricao AS modulo,
                   m.grupo, m.ordem, m.icone, m.url, m.menu, m.pasta
              FROM ger_usuario_modulo um
              JOIN ger_filial f ON f.id = um.id_filial AND f.ativo
              JOIN ger_modulo m ON m.id = um.id_modulo AND m.ativo
             WHERE um.id_usuario = @idUsuario
             ORDER BY f.nome, m.ordem
            """, new { idUsuario })).ToList();

        usuario.Funcoes = (await conexao.QueryAsync<long>(
            "SELECT id_funcao FROM ger_usuario_funcao WHERE id_usuario = @idUsuario ORDER BY id_funcao", new { idUsuario })).ToList();

        return usuario;
    }
}
