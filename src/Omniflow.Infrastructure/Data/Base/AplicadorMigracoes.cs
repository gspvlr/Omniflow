using System.Security.Cryptography;
using System.Text;
using Dapper;
using Npgsql;

namespace Omniflow.Infrastructure.Data.Base;

public static class AplicadorMigracoes
{
    private const long ChaveLock = 7068757769666001;

    private const string SqlTabela = """
        CREATE SCHEMA IF NOT EXISTS omniflow;
        CREATE TABLE IF NOT EXISTS omniflow.ger_migracao (
          nome         VARCHAR(200) PRIMARY KEY,
          hash         CHAR(64) NOT NULL,
          aplicado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        """;

    public static string LocalizarPasta(string? informada = null)
    {
        if (!string.IsNullOrWhiteSpace(informada))
        {
            if (Directory.Exists(informada)) return informada;
            throw new DirectoryNotFoundException($"Pasta de migrações não encontrada: {informada}");
        }

        foreach (var inicio in new[] { AppContext.BaseDirectory, Directory.GetCurrentDirectory() })
        {
            var pasta = new DirectoryInfo(inicio);
            while (pasta is not null)
            {
                var candidata = Path.Combine(pasta.FullName, "database", "init");
                if (Directory.Exists(candidata)) return candidata;
                pasta = pasta.Parent;
            }
        }

        throw new DirectoryNotFoundException("Pasta database/init não encontrada.");
    }

    public static async Task<int> AplicarAsync(string stringConexao, string pasta, int? linhaBase = null)
    {
        var arquivos = Directory.GetFiles(pasta, "*.sql").Order(StringComparer.Ordinal).ToArray();
        if (arquivos.Length == 0)
            throw new InvalidOperationException($"Nenhum script .sql encontrado em {pasta}.");

        await using var conexao = new NpgsqlConnection(stringConexao);
        await conexao.OpenAsync();
        await conexao.ExecuteAsync("SELECT pg_advisory_lock(@chave)", new { chave = ChaveLock });
        try
        {
            var temTabela = await conexao.ExecuteScalarAsync<bool>("SELECT to_regclass('omniflow.ger_migracao') IS NOT NULL");
            var temSchema = await conexao.ExecuteScalarAsync<bool>("SELECT to_regclass('omniflow.ger_usuario') IS NOT NULL");

            if (temSchema && !temTabela)
            {
                if (linhaBase is null)
                    throw new InvalidOperationException(
                        "Banco existente sem tabela omniflow.ger_migracao. Informe --linha-base=N (número do último script já aplicado) para registrar a linha de base.");

                await conexao.ExecuteAsync(SqlTabela);
                await using var txBase = await conexao.BeginTransactionAsync();
                foreach (var arquivo in arquivos)
                {
                    var nome = Path.GetFileName(arquivo);
                    if (NumeroDoScript(nome) > linhaBase.Value) continue;
                    var hash = Hash(Normalizar(await File.ReadAllTextAsync(arquivo, Encoding.UTF8)));
                    await conexao.ExecuteAsync(
                        "INSERT INTO omniflow.ger_migracao (nome, hash) VALUES (@nome, @hash)",
                        new { nome, hash }, txBase);
                }
                await txBase.CommitAsync();
            }
            else if (linhaBase is not null)
            {
                throw new InvalidOperationException(temTabela
                    ? "O banco já possui omniflow.ger_migracao; remova --linha-base."
                    : "O banco está vazio; não informe --linha-base em banco novo.");
            }
            else
            {
                await conexao.ExecuteAsync(SqlTabela);
            }

            var existentes = (await conexao.QueryAsync<(string Nome, string Hash)>(
                "SELECT nome, hash FROM omniflow.ger_migracao"))
                .ToDictionary(m => m.Nome, m => m.Hash, StringComparer.Ordinal);

            var aplicadas = 0;
            foreach (var arquivo in arquivos)
            {
                var nome = Path.GetFileName(arquivo);
                var sql = Normalizar(await File.ReadAllTextAsync(arquivo, Encoding.UTF8));
                var hash = Hash(sql);

                if (existentes.TryGetValue(nome, out var gravado))
                {
                    if (!string.Equals(gravado, hash, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidOperationException($"Script {nome} foi alterado após ser aplicado (hash divergente).");
                    continue;
                }

                await using var tx = await conexao.BeginTransactionAsync();
                await using (var cmd = new NpgsqlCommand(sql, conexao, tx) { CommandTimeout = 300 })
                    await cmd.ExecuteNonQueryAsync();
                await conexao.ExecuteAsync(
                    "INSERT INTO omniflow.ger_migracao (nome, hash) VALUES (@nome, @hash)",
                    new { nome, hash }, tx);
                await tx.CommitAsync();
                aplicadas++;
            }

            return aplicadas;
        }
        finally
        {
            await conexao.ExecuteAsync("SELECT pg_advisory_unlock(@chave)", new { chave = ChaveLock });
        }
    }

    private static string Normalizar(string texto) => texto.Replace("\r\n", "\n").Replace("\r", "\n");

    private static string Hash(string texto) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(texto))).ToLowerInvariant();

    private static int NumeroDoScript(string nome)
    {
        var i = 0;
        while (i < nome.Length && char.IsDigit(nome[i])) i++;
        return i > 0 && int.TryParse(nome[..i], out var n)
            ? n
            : throw new InvalidOperationException($"Script sem prefixo numérico: {nome}");
    }
}
