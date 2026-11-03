using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace Omniflow.Tests;

public class ApiFixture : WebApplicationFactory<Program>
{
    public const string Senha = "Omniflow@2026";
    private readonly ConcurrentDictionary<string, string> tokens = new();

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
