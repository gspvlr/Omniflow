using System.Data;
using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Dtos.Usuarios;
using Omniflow.Application.Interfaces.Usuarios;
using Omniflow.Infrastructure.Data.Auth;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Usuarios;

public class UsuariosRepository(NpgsqlDataSource dataSource, CacheSessoes sessoes) : IUsuariosRepository
{
    private const string Entidade = "USUARIO";

    private const string SqlSelect = """
        SELECT u.id, u.nome, u.login, u.email, u.cpf, u.cargo, u.id_departamento, d.nome AS departamento,
               u.id_filial, f.nome AS filial, u.id_gestor, g.nome AS gestor, u.e_gestor, u.ativo,
               u.data_admissao, u.ultimo_acesso, u.matricula, u.telefone, u.celular,
               u.id_supervisor, s.nome AS supervisor, u.data_criacao
          FROM ger_usuario u
          LEFT JOIN ger_departamento d ON d.id = u.id_departamento
          LEFT JOIN ger_filial f ON f.id = u.id_filial
          LEFT JOIN ger_usuario g ON g.id = u.id_gestor
          LEFT JOIN ger_usuario s ON s.id = u.id_supervisor
        """;

    public async Task<IEnumerable<UsuarioResumoDto>> ListarAsync(long idEditor, long[] filiais)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<UsuarioResumoDto>($"""
            {SqlSelect}
             WHERE u.id = @idEditor
                OR EXISTS (SELECT 1 FROM ger_usuario_modulo um WHERE um.id_usuario = u.id AND um.id_filial = ANY(@filiais))
                OR (NOT EXISTS (SELECT 1 FROM ger_usuario_modulo um WHERE um.id_usuario = u.id) AND u.id_filial = ANY(@filiais))
             ORDER BY u.nome
            """, new { idEditor, filiais });
    }

    public async Task<UsuarioDto?> ObterAsync(long id)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var usuario = await conexao.QueryFirstOrDefaultAsync<UsuarioDto>($"{SqlSelect} WHERE u.id = @id", new { id });
        if (usuario is not null)
            usuario.Permissoes = (await conexao.QueryAsync<PermissaoInput>(
                "SELECT id_filial, id_modulo FROM ger_usuario_modulo WHERE id_usuario = @id ORDER BY id_filial, id_modulo",
                new { id })).ToList();
        return usuario;
    }

    public async Task<string?> CampoEmConflitoAsync(long? id, string cpf, string email, string login)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<string?>("""
            SELECT CASE WHEN cpf = @cpf THEN 'CPF'
                        WHEN lower(email) = lower(@email) THEN 'e-mail'
                        ELSE 'login' END
              FROM ger_usuario
             WHERE id IS DISTINCT FROM @id
               AND (cpf = @cpf OR lower(email) = lower(@email) OR lower(login) = lower(@login))
             LIMIT 1
            """, new { id, cpf, email, login });
    }

    public async Task<bool> CriariaCicloAsync(long idUsuario, long idGestor)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<bool>("""
            WITH RECURSIVE acima AS (
                SELECT id, id_gestor, 1 AS profundidade FROM ger_usuario WHERE id = @idGestor
                UNION ALL
                SELECT u.id, u.id_gestor, a.profundidade + 1
                  FROM ger_usuario u
                  JOIN acima a ON u.id = a.id_gestor
                 WHERE a.profundidade < 20
            )
            SELECT EXISTS (SELECT 1 FROM acima WHERE id = @idUsuario)
            """, new { idUsuario, idGestor });
    }

    public async Task<long> CriarAsync(UsuarioDadosInput dados, string senhaHash, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = Parametros(dados);
        parametros.Add("senhaHash", senhaHash);

        var id = await conexao.ExecuteScalarAsync<long>("""
            INSERT INTO ger_usuario (nome, cpf, email, login, senha_hash, trocar_senha, matricula, telefone, celular, cargo,
                                     data_admissao, id_departamento, id_filial, id_gestor, id_supervisor, e_gestor)
            VALUES (@Nome, @Cpf, @Email, @Login, @senhaHash, FALSE, @Matricula, @Telefone, @Celular, @Cargo,
                    @DataAdmissao, @IdDepartamento, @IdFilial, @IdGestor, @IdSupervisor, @EGestor)
            RETURNING id
            """, parametros, transacao);

        await SalvarPermissoesAsync(conexao, transacao, id, dados.Permissoes);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "CRIACAO", idUsuarioLogado, $"Login {dados.Login}");
        await transacao.CommitAsync();
        return id;
    }

    public async Task<bool> EditarAsync(long id, UsuarioDadosInput dados, long idUsuarioLogado, bool girarCarimbo = false)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var parametros = Parametros(dados);
        parametros.Add("id", id);

        var sqlCarimbo = girarCarimbo ? ", carimbo = gen_random_uuid()" : "";
        var alteradas = await conexao.ExecuteAsync($"""
            UPDATE ger_usuario
               SET nome = @Nome, cpf = @Cpf, email = @Email, login = @Login, matricula = @Matricula, telefone = @Telefone,
                   celular = @Celular, cargo = @Cargo, data_admissao = @DataAdmissao, id_departamento = @IdDepartamento,
                   id_filial = @IdFilial, id_gestor = @IdGestor, id_supervisor = @IdSupervisor, e_gestor = @EGestor,
                   data_alteracao = now(){sqlCarimbo}
             WHERE id = @id
            """, parametros, transacao);

        if (alteradas == 0)
            return false;

        if (girarCarimbo)
            await conexao.ExecuteAsync(
                "UPDATE ger_usuario_token SET expira_em = now() WHERE id_usuario = @id AND usado_em IS NULL AND expira_em > now()",
                new { id }, transacao);

        await conexao.ExecuteAsync("DELETE FROM ger_usuario_modulo WHERE id_usuario = @id", new { id }, transacao);
        await SalvarPermissoesAsync(conexao, transacao, id, dados.Permissoes);
        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, "ALTERACAO", idUsuarioLogado, girarCarimbo ? "E-mail alterado" : null);
        await transacao.CommitAsync();
        if (girarCarimbo)
            sessoes.Esquecer(id);
        return true;
    }

    public async Task<bool> AlterarSituacaoAsync(long id, bool ativo, long idUsuarioLogado)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();

        var alteradas = await conexao.ExecuteAsync(
            "UPDATE ger_usuario SET ativo = @ativo, data_alteracao = now(), carimbo = gen_random_uuid() WHERE id = @id AND ativo <> @ativo",
            new { id, ativo }, transacao);

        if (alteradas == 0)
            return false;

        await Auditoria.RegistrarAsync(conexao, transacao, Entidade, id, ativo ? "ATIVACAO" : "INATIVACAO", idUsuarioLogado);
        await transacao.CommitAsync();
        sessoes.Esquecer(id);
        return true;
    }

    public async Task<IEnumerable<OpcaoDto>> ListarFiliaisAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>("SELECT id, nome FROM ger_filial WHERE ativo ORDER BY nome");
    }

    public async Task<IEnumerable<ModuloDto>> ListarModulosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ModuloDto>("SELECT id, descricao, grupo FROM ger_modulo WHERE ativo ORDER BY ordem");
    }

    public async Task<IEnumerable<OpcaoDto>> ListarGestoresAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<OpcaoDto>("SELECT id, nome FROM ger_usuario WHERE ativo AND e_gestor ORDER BY nome");
    }

    public async Task<IEnumerable<string>> ListarCargosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<string>("SELECT DISTINCT cargo FROM ger_usuario WHERE cargo IS NOT NULL ORDER BY cargo");
    }

    private static DynamicParameters Parametros(UsuarioDadosInput dados) => new(new
    {
        dados.Nome,
        dados.Cpf,
        dados.Email,
        dados.Login,
        dados.Matricula,
        dados.Telefone,
        dados.Celular,
        dados.Cargo,
        DataAdmissao = dados.DataAdmissao?.Date,
        dados.IdDepartamento,
        dados.IdFilial,
        dados.IdGestor,
        dados.IdSupervisor,
        dados.EGestor
    });

    private static Task SalvarPermissoesAsync(IDbConnection conexao, IDbTransaction transacao, long idUsuario, List<PermissaoInput> permissoes) =>
        conexao.ExecuteAsync(
            "INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo) VALUES (@idUsuario, @IdFilial, @IdModulo)",
            permissoes.Distinct().Select(p => new { idUsuario, p.IdFilial, p.IdModulo }), transacao);
}
