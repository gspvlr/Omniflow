using System.Data;
using Dapper;

namespace Omniflow.Infrastructure.Data.Base;

public static class Auditoria
{
    public static Task RegistrarAsync(IDbConnection conexao, IDbTransaction transacao,
        string entidade, long idRegistro, string acao, long? idUsuario, string? detalhes = null, string? origem = null) =>
        conexao.ExecuteAsync("""
            INSERT INTO ger_log (entidade, id_registro, acao, id_usuario, detalhes, origem)
            VALUES (@entidade, @idRegistro, @acao, @idUsuario, @detalhes, @origem)
            """, new { entidade, idRegistro, acao, idUsuario, detalhes, origem }, transacao);
}
