using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using Omniflow.Application.Interfaces.Geral;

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
    private static readonly string Banco = Environment.GetEnvironmentVariable("OMNIFLOW_BANCO_TESTES") ?? "omniflow_testes";
    private static readonly string Conexao = "Host=localhost;Port=5440;Database=" + Banco + ";Username=omniflow;Password=omniflow_dev;Search Path=omniflow";
    private readonly ConcurrentDictionary<string, string> tokens = new();

    public EmailFalso Emails { get; } = new();

    public ApiFixture()
    {
        RecriarBanco();
        Environment.SetEnvironmentVariable("ConnectionStrings__Omniflow", Conexao);
    }

    private static void RecriarBanco()
    {
        using (var servidor = new NpgsqlConnection(new NpgsqlConnectionStringBuilder(Conexao) { Database = "postgres", SearchPath = null }.ConnectionString))
        {
            servidor.Open();
            servidor.Execute($"DROP DATABASE IF EXISTS {Banco} WITH (FORCE)");
            servidor.Execute($"CREATE DATABASE {Banco}");
        }

        var pasta = new DirectoryInfo(AppContext.BaseDirectory);
        while (!Directory.Exists(Path.Combine(pasta!.FullName, "database", "init"))) pasta = pasta.Parent;
        using var banco = new NpgsqlConnection(Conexao);
        banco.Open();
        foreach (var script in Directory.GetFiles(Path.Combine(pasta.FullName, "database", "init"), "*.sql").Order())
            banco.Execute(File.ReadAllText(script));
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.UseSetting("Limites:LoginPorMinuto", "1000").UseSetting("BackgroundServices:ApuracaoInsignias", "false").ConfigureServices(servicos =>
        {
            servicos.RemoveAll<IEmailService>();
            servicos.AddSingleton<IEmailService>(Emails);
        });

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
        await using var conexao = await Services.GetRequiredService<NpgsqlDataSource>().OpenConnectionAsync();
        return await conexao.ExecuteScalarAsync<T>(sql, parametros);
    }
}

[CollectionDefinition("api")]
public class ApiCollection : ICollectionFixture<ApiFixture>;
