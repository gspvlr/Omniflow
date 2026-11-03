using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Interfaces.Auth;

namespace Omniflow.Infrastructure.Data.Auth;

public class AuthRepository(NpgsqlDataSource dataSource) : IAuthRepository
{
    private const string SqlCredencial = """
        SELECT id, nome, senha_hash, trocar_senha
          FROM ger_usuario
         WHERE ativo
        """;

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
        await conexao.ExecuteAsync("UPDATE ger_usuario SET ultimo_acesso = now() WHERE id = @idUsuario", new { idUsuario });
    }

    public async Task AlterarSenhaAsync(long idUsuario, string senhaHash)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await conexao.ExecuteAsync(
            "UPDATE ger_usuario SET senha_hash = @senhaHash, trocar_senha = FALSE WHERE id = @idUsuario",
            new { idUsuario, senhaHash });
    }

    public async Task<UsuarioLogadoDto?> ObterUsuarioLogadoAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var usuario = await conexao.QueryFirstOrDefaultAsync<UsuarioLogadoDto>("""
            SELECT id, nome, email, login, trocar_senha, id_departamento, id_filial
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
