using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using Dapper;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Infrastructure.Data.Base;

namespace Omniflow.Tests;

public class EmailFalso : IEmailService
{
    public ConcurrentQueue<(string Para, string Assunto, string Html)> Enviados { get; } = new();

    public Task EnviarAsync(string para, string assunto, string html)
    {
        Enviados.Enqueue((para, assunto, html));
        return Task.CompletedTask;
    }
}

public class ApiFixture : WebApplicationFactory<Program>
{
    public const string Senha = "Omniflow@2026";
    private readonly string banco;
    private readonly string conexao;
    private readonly ConcurrentDictionary<string, string> tokens = new();
    private int bancoRemovido;

    public EmailFalso Emails { get; } = new();

    public ApiFixture()
    {
        var prefixo = Environment.GetEnvironmentVariable("OMNIFLOW_BANCO_TESTES") ?? "omniflow_testes";
        if (!Regex.IsMatch(prefixo, "^[a-zA-Z_][a-zA-Z0-9_]{0,40}$"))
            throw new InvalidOperationException("OMNIFLOW_BANCO_TESTES inválido.");
        banco = $"{prefixo}_{Guid.NewGuid():N}"[..Math.Min(prefixo.Length + 9, 60)].ToLowerInvariant();
        conexao = "Host=localhost;Port=5440;Database=" + banco + ";Username=omniflow;Password=omniflow_dev;Search Path=omniflow";
        RecriarBanco();
    }

    private void RecriarBanco()
    {
        using (var servidor = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(conexao) { Database = "postgres", SearchPath = null }.ConnectionString))
        {
            servidor.Open();
            servidor.Execute($"DROP DATABASE IF EXISTS {banco} WITH (FORCE)");
            servidor.Execute($"CREATE DATABASE {banco}");
        }

        AplicadorMigracoes.AplicarAsync(conexao, AplicadorMigracoes.LocalizarPasta()).GetAwaiter().GetResult();
    }

    private void RemoverBanco()
    {
        if (Interlocked.Exchange(ref bancoRemovido, 1) != 0) return;
        using var servidor = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(conexao) { Database = "postgres", SearchPath = null }.ConnectionString);
        servidor.Open();
        servidor.Execute($"DROP DATABASE IF EXISTS {banco} WITH (FORCE)");
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder
            .UseSetting("ConnectionStrings:Omniflow", conexao)
            .UseSetting("Limites:LoginPorMinuto", "1000")
            .UseSetting("BackgroundServices:ApuracaoInsignias", "false")
            .ConfigureServices(servicos =>
            {
                servicos.RemoveAll<IEmailService>();
                servicos.AddSingleton<IEmailService>(Emails);
            });

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing) RemoverBanco();
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        RemoverBanco();
    }

    public async Task<HttpClient> ClienteAsync(string login)
    {
        if (!tokens.TryGetValue(login, out var token))
        {
            var resposta = await CreateClient().PostAsJsonAsync("/auth/login", new { login, senha = Senha });
            resposta.EnsureSuccessStatusCode();
            token = (await resposta.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString()!;
            tokens[login] = token;
        }

        var cliente = CreateClient();
        cliente.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return cliente;
    }

    public async Task<T?> SqlAsync<T>(string sql, object? parametros = null)
    {
        await using var conn = await Services.GetRequiredService<NpgsqlDataSource>().OpenConnectionAsync();
        return await conn.ExecuteScalarAsync<T>(sql, parametros);
    }
}

[CollectionDefinition("api")]
public class ApiCollection : ICollectionFixture<ApiFixture>;
