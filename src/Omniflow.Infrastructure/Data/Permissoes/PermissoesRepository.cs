using Dapper;
using Npgsql;
using Omniflow.Application.Dtos.Permissoes;
using Omniflow.Application.Dtos.Usuarios;
using Omniflow.Application.Interfaces.Permissoes;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Infrastructure.Data.Permissoes;

public class PermissoesRepository(NpgsqlDataSource dataSource) : IPermissoesRepository
{
    public async Task<IEnumerable<ModuloCatalogoDto>> ListarModulosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<ModuloCatalogoDto>("SELECT id, descricao, grupo, ordem, menu FROM ger_modulo WHERE ativo ORDER BY ordem");
    }

    public async Task<IEnumerable<FuncaoCatalogoDto>> ListarFuncoesAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<FuncaoCatalogoDto>("SELECT id, id_modulo, descricao, detalhe FROM ger_funcao ORDER BY id_modulo, ordem");
    }

    public async Task<PermissoesUsuarioDto> ObterAsync(long idUsuario)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        var modulos = (await conexao.QueryAsync<(long IdFilial, long IdModulo)>(
            "SELECT id_filial, id_modulo FROM ger_usuario_modulo WHERE id_usuario = @idUsuario ORDER BY id_filial, id_modulo", new { idUsuario }))
            .Select(p => new PermissaoInput(p.IdFilial, p.IdModulo)).ToList();
        var funcoes = (await conexao.QueryAsync<long>(
            "SELECT id_funcao FROM ger_usuario_funcao WHERE id_usuario = @idUsuario ORDER BY id_funcao", new { idUsuario })).ToList();
        return new PermissoesUsuarioDto(modulos, funcoes);
    }

    public async Task<IEnumerable<FuncaoUsuarioDto>> ListarFuncoesDeTodosAsync()
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        return await conexao.QueryAsync<FuncaoUsuarioDto>("""
            SELECT uf.id_usuario, uf.id_funcao
              FROM ger_usuario_funcao uf
              JOIN ger_usuario u ON u.id = uf.id_usuario AND u.ativo
            """);
    }

    public async Task SalvarAsync(long idUsuario, PermissoesUsuarioDto permissoes, string detalhes, long idEditor)
    {
        await using var conexao = await dataSource.OpenConnectionAsync();
        await using var transacao = await conexao.BeginTransactionAsync();
        await conexao.ExecuteAsync("DELETE FROM ger_usuario_modulo WHERE id_usuario = @idUsuario", new { idUsuario }, transacao);
        await conexao.ExecuteAsync("DELETE FROM ger_usuario_funcao WHERE id_usuario = @idUsuario", new { idUsuario }, transacao);
        await conexao.ExecuteAsync(
            "INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo) VALUES (@idUsuario, @IdFilial, @IdModulo)",
            permissoes.Modulos.Select(p => new { idUsuario, p.IdFilial, p.IdModulo }), transacao);
        await conexao.ExecuteAsync(
            "INSERT INTO ger_usuario_funcao (id_usuario, id_funcao) VALUES (@idUsuario, @idFuncao)",
            permissoes.Funcoes.Select(idFuncao => new { idUsuario, idFuncao }), transacao);
        await conexao.ExecuteAsync("UPDATE ger_usuario SET data_alteracao = now() WHERE id = @idUsuario", new { idUsuario }, transacao);
        await Auditoria.RegistrarAsync(conexao, transacao, "USUARIO", idUsuario, "PERMISSOES", idEditor, detalhes);
        await transacao.CommitAsync();
    }
}
