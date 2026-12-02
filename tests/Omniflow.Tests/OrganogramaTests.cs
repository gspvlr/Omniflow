using System.Net;

namespace Omniflow.Tests;

[Collection("api")]
public class OrganogramaTests(ApiFixture api)
{
    [Fact]
    public async Task Organograma_traz_a_hierarquia_e_so_mostra_alcadas_para_quem_cuida_delas()
    {
        var admin = await (await (await api.ClienteAsync("admin")).GetAsync("/organograma")).JsonAsync();
        var pessoas = admin.GetProperty("colaboradores").EnumerateArray().ToList();
        Assert.True(pessoas.Count >= 48);
        var simone = pessoas.Single(p => p.GetProperty("nome").GetString() == "Simone Carvalho");
        var rafael = pessoas.Single(p => p.GetProperty("id").GetInt64() == simone.GetProperty("idChefe").GetInt64());
        Assert.Equal("Gerente de compras", rafael.GetProperty("cargo").GetString());
        Assert.Contains(admin.GetProperty("alcadas").EnumerateArray(), a => a.GetProperty("idUsuario").GetInt64() == rafael.GetProperty("id").GetInt64());

        var ana = await (await (await api.ClienteAsync("ana")).GetAsync("/organograma")).JsonAsync();
        Assert.Equal(System.Text.Json.JsonValueKind.Null, ana.GetProperty("alcadas").ValueKind);
    }
}
