using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class InicioTests(ApiFixture api)
{
    private Task LimparFavoritosAsync(string login) =>
        api.SqlAsync<int>("DELETE FROM ger_usuario_favorito WHERE id_usuario = (SELECT id FROM ger_usuario WHERE login = @login)", new { login });

    private static async Task<bool> AlternarAsync(HttpClient cliente, long idModulo)
    {
        var resposta = await cliente.PostAsync($"/inicio/favoritos/{idModulo}", null);
        resposta.EnsureSuccessStatusCode();
        return (await resposta.JsonAsync()).GetProperty("favorito").GetBoolean();
    }

    private static async Task<long[]> FavoritosAsync(HttpClient cliente) =>
        (await (await cliente.GetAsync("/inicio/favoritos")).JsonAsync())
            .EnumerateArray().Select(f => f.GetProperty("idModulo").GetInt64()).ToArray();

    [Fact]
    public async Task Fixar_de_novo_tira_o_atalho()
    {
        await LimparFavoritosAsync("bruno");
        var bruno = await api.ClienteAsync("bruno");

        Assert.True(await AlternarAsync(bruno, 2));
        Assert.Equal(new long[] { 2 }, await FavoritosAsync(bruno));
        Assert.False(await AlternarAsync(bruno, 2));
        Assert.Empty(await FavoritosAsync(bruno));
    }

    [Fact]
    public async Task Nao_fixa_tela_sem_permissao()
    {
        var ana = await api.ClienteAsync("ana");
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.PostAsync("/inicio/favoritos/10", null)).StatusCode);
    }

    [Fact]
    public async Task Limite_de_cinco_atalhos()
    {
        await LimparFavoritosAsync("admin");
        var admin = await api.ClienteAsync("admin");
        foreach (var modulo in new long[] { 1, 2, 3, 4, 10 })
            Assert.True(await AlternarAsync(admin, modulo));

        var sexto = await admin.PostAsync("/inicio/favoritos/11", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, sexto.StatusCode);
        Assert.Equal(5, (await FavoritosAsync(admin)).Length);
        await LimparFavoritosAsync("admin");
    }

    [Fact]
    public async Task Pendencias_so_trazem_o_que_tem_quantidade()
    {
        var pendencias = await (await (await api.ClienteAsync("diego")).GetAsync("/inicio/pendencias")).Content.ReadFromJsonAsync<JsonElement>();
        Assert.All(pendencias.EnumerateArray(), p => Assert.True(p.GetProperty("quantidade").GetInt32() > 0));
    }
}
