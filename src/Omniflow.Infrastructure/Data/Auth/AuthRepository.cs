using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Interfaces.Auth;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Auth;

public class AuthRepository(NpgsqlDataSource dataSource) : IAuthRepository
{
    private const string SqlCredencial = """
        SELECT id, nome, email, senha_hash, trocar_senha, bloqueado_ate, carimbo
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
               SET senha_hash = @senhaHash, trocar_senha = FALSE, falhas_login = 0, bloqueado_ate = NULL, carimbo = gen_random_uuid()
             WHERE id = @idUsuario
            """, new { idUsuario, senhaHash }, transacao);
        await Auditoria.RegistrarAsync(conexao, transacao, "USUARIO", idUsuario, "SENHA_DEFINIDA", idUsuario, null, $"LINK {ip}");
        await transacao.CommitAsync();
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

    public async Task RegistrarAcessoAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync(
            "UPDATE ger_usuario SET ultimo_acesso = now(), falhas_login = 0, bloqueado_ate = NULL WHERE id = @idUsuario", new { idUsuario });
    }

    public async Task RegistrarFalhaAsync(long idUsuario, int limite, TimeSpan bloqueio)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync("""
            UPDATE ger_usuario
               SET falhas_login = CASE WHEN falhas_login + 1 >= @limite THEN 0 ELSE falhas_login + 1 END,
                   bloqueado_ate = CASE WHEN falhas_login + 1 >= @limite THEN now() + @bloqueio ELSE bloqueado_ate END
             WHERE id = @idUsuario
            """, new { idUsuario, limite, bloqueio });
    }

    public async Task<bool> SessaoValidaAsync(long idUsuario, Guid carimbo)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>(
            "SELECT EXISTS (SELECT 1 FROM ger_usuario WHERE id = @idUsuario AND ativo AND carimbo = @carimbo)", new { idUsuario, carimbo });
    }

    public async Task<Guid> AlterarSenhaAsync(long idUsuario, string senhaHash)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<Guid>(
            "UPDATE ger_usuario SET senha_hash = @senhaHash, trocar_senha = FALSE, carimbo = gen_random_uuid() WHERE id = @idUsuario RETURNING carimbo",
            new { idUsuario, senhaHash });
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
                   m.grupo, m.ordem, m.icone, m.url
              FROM ger_usuario_modulo um
              JOIN ger_filial f ON f.id = um.id_filial AND f.ativo
              JOIN ger_modulo m ON m.id = um.id_modulo AND m.ativo
             WHERE um.id_usuario = @idUsuario
             ORDER BY f.nome, m.ordem
            """, new { idUsuario })).ToList();

        return usuario;
    }
}
