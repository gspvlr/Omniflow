using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class ChatTests(ApiFixture api)
{
    private static async Task<long> AbrirAsync(HttpClient cliente, object corpo)
    {
        var resposta = await cliente.PostAsJsonAsync("/chat", corpo);
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    private static async Task<JsonElement?> NaListaAsync(HttpClient cliente, string tipo, long id) =>
        (await (await cliente.GetAsync("/chat")).JsonAsync()).EnumerateArray()
            .Cast<JsonElement?>()
            .FirstOrDefault(c => c!.Value.GetProperty("tipo").GetString() == tipo && c.Value.GetProperty("id").GetInt64() == id);

    [Fact]
    public async Task Conversa_direta_e_unica_e_so_os_dois_participam()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var carla = await api.ClienteAsync("carla");

        var id = await AbrirAsync(ana, new { participantes = new[] { 3 } });
        Assert.Equal(id, await AbrirAsync(bruno, new { participantes = new[] { 2 } }));

        var enviada = await ana.PostAsJsonAsync($"/chat/{id}/conversa", new { texto = "Bruno, viu a cotação das cadeiras?" });
        Assert.Equal(HttpStatusCode.Created, enviada.StatusCode);
        var idMensagem = (await enviada.JsonAsync()).GetProperty("id").GetInt64();

        var item = await NaListaAsync(bruno, "D", id);
        Assert.Equal("Ana Ribeiro", item!.Value.GetProperty("titulo").GetString());
        Assert.True(item.Value.GetProperty("naoLidas").GetInt32() >= 1);
        Assert.Equal("Bruno, viu a cotação das cadeiras?", item.Value.GetProperty("ultimaMensagem").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsJsonAsync($"/chat/{id}/conversa/lidas", new { ateId = idMensagem })).StatusCode);
        Assert.Equal(0, (await NaListaAsync(bruno, "D", id))!.Value.GetProperty("naoLidas").GetInt32());

        Assert.Null(await NaListaAsync(carla, "D", id));
        Assert.Equal(HttpStatusCode.NotFound, (await carla.GetAsync($"/chat/{id}/conversa")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await carla.PostAsJsonAsync($"/chat/{id}/conversa", new { texto = "oi" })).StatusCode);
    }

    [Fact]
    public async Task Grupo_precisa_de_nome_e_de_mais_alguem()
    {
        var ana = await api.ClienteAsync("ana");
        var carla = await api.ClienteAsync("carla");

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ana.PostAsJsonAsync("/chat", new { participantes = new[] { 3, 4 } })).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ana.PostAsJsonAsync("/chat", new { participantes = new[] { 2 }, nome = "Só eu" })).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ana.PostAsJsonAsync("/chat", new { participantes = new[] { 99999 } })).StatusCode);

        var id = await AbrirAsync(ana, new { participantes = new[] { 3, 4 }, nome = "Compras do RH" });
        var conversa = await (await carla.GetAsync($"/chat/{id}/conversa")).JsonAsync();
        Assert.Equal(3, conversa.GetProperty("participantes").GetArrayLength());
        Assert.Equal("Compras do RH", (await NaListaAsync(carla, "G", id))!.Value.GetProperty("titulo").GetString());
    }

    [Fact]
    public async Task Solicitacao_com_mensagem_aparece_na_lista_de_quem_participa()
    {
        var ana = await api.ClienteAsync("ana");
        var id = await Cenario.CriarEnviadaAsync(ana);
        Assert.Null(await NaListaAsync(ana, "S", id));

        await ana.PostAsJsonAsync($"/solicitacoes/{id}/conversa", new { texto = "Preciso até sexta." });

        var item = await NaListaAsync(ana, "S", id);
        Assert.StartsWith("SC-", item!.Value.GetProperty("titulo").GetString());
        Assert.Null(await NaListaAsync(await api.ClienteAsync("diego"), "S", id));
    }
}
