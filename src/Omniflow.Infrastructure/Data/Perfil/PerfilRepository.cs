using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Perfil;
using Omniflow.Application.Interfaces.Perfil;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Perfil;

public class PerfilRepository(NpgsqlDataSource dataSource) : IPerfilRepository
{
    private const string Entidade = "USUARIO";
    private const string Origem = "PERFIL";

    public async Task<PerfilDto?> ObterAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryFirstOrDefaultAsync<PerfilDto>("""
            SELECT u.id, u.nome, u.login, u.email, u.telefone, u.celular, u.cargo, u.matricula,
                   d.nome AS departamento, f.nome AS filial, g.nome AS gestor,
                   u.data_admissao, u.ultimo_acesso, u.data_criacao, u.foto
              FROM ger_usuario u
              LEFT JOIN ger_departamento d ON d.id = u.id_departamento
              LEFT JOIN ger_filial f ON f.id = u.id_filial
              LEFT JOIN ger_usuario g ON g.id = u.id_gestor
             WHERE u.id = @idUsuario AND u.ativo
            """, new { idUsuario });
    }

    public async Task<bool> AlterarContatoAsync(long idUsuario, string? telefone, string? celular)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync("""
            UPDATE ger_usuario SET telefone = @telefone, celular = @celular, data_alteracao = now()
             WHERE id = @idUsuario AND ativo
            """, new { idUsuario, telefone, celular }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, idUsuario, "ALTERACAO", idUsuario, "Telefone e celular", Origem);
        await transacao.CommitAsync();
        return true;
    }

    public async Task<bool> AlterarFotoAsync(long idUsuario, string? foto)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync(
            "UPDATE ger_usuario SET foto = @foto, data_alteracao = now() WHERE id = @idUsuario AND ativo",
            new { idUsuario, foto }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, idUsuario, "ALTERACAO", idUsuario,
            foto is null ? "Foto removida" : "Foto alterada", Origem);
        await transacao.CommitAsync();
        return true;
    }
}
