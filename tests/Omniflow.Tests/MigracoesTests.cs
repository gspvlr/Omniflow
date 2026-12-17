using Dapper;
using Npgsql;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Tests;

public class MigracoesTests
{
    private static async Task ComBancoTemporarioAsync(Func<string, Task> acao)
    {
        var banco = $"omniflow_mig_{Guid.NewGuid():N}"[..24];
        var servidor = "Host=localhost;Port=5440;Database=postgres;Username=omniflow;Password=omniflow_dev";
        var conexao = $"Host=localhost;Port=5440;Database={banco};Username=omniflow;Password=omniflow_dev;Search Path=omniflow";

        await using (var conn = new NpgsqlConnection(servidor))
        {
            await conn.OpenAsync();
            await conn.ExecuteAsync($"CREATE DATABASE {banco}");
        }

        try
        {
            await acao(conexao);
        }
        finally
        {
            await using var conn = new NpgsqlConnection(servidor);
            await conn.OpenAsync();
            await conn.ExecuteAsync($"DROP DATABASE IF EXISTS {banco} WITH (FORCE)");
        }
    }

    [Fact]
    public async Task Aplica_todos_os_scripts_uma_vez_e_rejeita_hash_alterado()
    {
        await ComBancoTemporarioAsync(async conexao =>
        {
            var pastaTemp = Path.Combine(Path.GetTempPath(), $"omniflow-mig-{Guid.NewGuid():N}");
            Directory.CreateDirectory(pastaTemp);
            try
            {
                await File.WriteAllTextAsync(Path.Combine(pastaTemp, "01-base.sql"),
                    "CREATE SCHEMA IF NOT EXISTS omniflow;\r\nCREATE TABLE omniflow.teste_mig (id INT PRIMARY KEY);\r\n");
                await File.WriteAllTextAsync(Path.Combine(pastaTemp, "02-extra.sql"),
                    "INSERT INTO omniflow.teste_mig VALUES (1);\n");

                Assert.Equal(2, await AplicadorMigracoes.AplicarAsync(conexao, pastaTemp));
                Assert.Equal(0, await AplicadorMigracoes.AplicarAsync(conexao, pastaTemp));

                await File.WriteAllTextAsync(Path.Combine(pastaTemp, "01-base.sql"),
                    "CREATE SCHEMA IF NOT EXISTS omniflow;\nCREATE TABLE omniflow.teste_mig (id INT PRIMARY KEY);\n");
                Assert.Equal(0, await AplicadorMigracoes.AplicarAsync(conexao, pastaTemp));

                await File.WriteAllTextAsync(Path.Combine(pastaTemp, "02-extra.sql"),
                    "INSERT INTO omniflow.teste_mig VALUES (2);\n");
                var erro = await Assert.ThrowsAsync<InvalidOperationException>(() => AplicadorMigracoes.AplicarAsync(conexao, pastaTemp));
                Assert.Contains("hash", erro.Message, StringComparison.OrdinalIgnoreCase);
            }
            finally
            {
                Directory.Delete(pastaTemp, true);
            }
        });
    }

    [Fact]
    public async Task Banco_existente_sem_controle_exige_linha_base_explicita()
    {
        await ComBancoTemporarioAsync(async conexao =>
        {
            var pastaTemp = Path.Combine(Path.GetTempPath(), $"omniflow-mig-{Guid.NewGuid():N}");
            Directory.CreateDirectory(pastaTemp);
            try
            {
                await using (var db = new NpgsqlConnection(conexao))
                {
                    await db.OpenAsync();
                    await db.ExecuteAsync("CREATE SCHEMA omniflow; CREATE TABLE omniflow.ger_usuario (id BIGINT PRIMARY KEY);");
                }

                await File.WriteAllTextAsync(Path.Combine(pastaTemp, "01-schema.sql"),
                    "CREATE TABLE omniflow.ger_usuario (id BIGINT PRIMARY KEY);");
                await File.WriteAllTextAsync(Path.Combine(pastaTemp, "02-nova.sql"),
                    "CREATE TABLE omniflow.nova_tabela (id INT PRIMARY KEY);");

                var semBase = await Assert.ThrowsAsync<InvalidOperationException>(() => AplicadorMigracoes.AplicarAsync(conexao, pastaTemp));
                Assert.Contains("--linha-base", semBase.Message);

                Assert.Equal(1, await AplicadorMigracoes.AplicarAsync(conexao, pastaTemp, linhaBase: 1));
                Assert.Equal(0, await AplicadorMigracoes.AplicarAsync(conexao, pastaTemp));

                await using var check = new NpgsqlConnection(conexao);
                await check.OpenAsync();
                Assert.True(await check.ExecuteScalarAsync<bool>("SELECT to_regclass('omniflow.nova_tabela') IS NOT NULL"));
            }
            finally
            {
                Directory.Delete(pastaTemp, true);
            }
        });
    }
}
