using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class PreferenciasTests(ApiFixture api)
{
    private static async Task<JsonElement> LerAsync(HttpClient cliente, string chave) =>
        (await (await cliente.GetAsync($"/preferencias/{chave}")).JsonAsync()).GetProperty("valor");

    private static Task<HttpResponseMessage> GravarAsync(HttpClient cliente, string chave, string? valor) =>
        cliente.PutAsJsonAsync($"/preferencias/{chave}", new { valor });

    [Fact]
    public async Task Grava_substitui_e_apaga_so_a_do_proprio_usuario()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var chave = $"solicitacoes.colunas-{GeradorDocumentos.Sufixo()}";

        Assert.Equal(JsonValueKind.Null, (await LerAsync(ana, chave)).ValueKind);

        Assert.Equal(HttpStatusCode.NoContent, (await GravarAsync(ana, chave, "[\"titulo\",\"valor\"]")).StatusCode);
        Assert.Equal("[\"titulo\",\"valor\"]", (await LerAsync(ana, chave)).GetString());
        Assert.Equal(JsonValueKind.Null, (await LerAsync(bruno, chave)).ValueKind);

        await GravarAsync(ana, chave, "compacta");
        Assert.Equal("compacta", (await LerAsync(ana, chave)).GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await GravarAsync(ana, chave, "")).StatusCode);
        Assert.Equal(JsonValueKind.Null, (await LerAsync(ana, chave)).ValueKind);

        await GravarAsync(ana, chave, "de novo");
        Assert.Equal(HttpStatusCode.NoContent, (await GravarAsync(ana, chave, null)).StatusCode);
        Assert.Equal(0L, await api.SqlAsync<long>("SELECT count(*) FROM ger_usuario_preferencia WHERE chave = @chave", new { chave }));
    }

    [Fact]
    public async Task Chave_fora_do_padrao_e_valor_grande_demais_sao_recusados()
    {
        var ana = await api.ClienteAsync("ana");

        Assert.Equal(HttpStatusCode.BadRequest, (await ana.GetAsync("/preferencias/Maiuscula")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await GravarAsync(ana, "com%20espaco", "x")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await GravarAsync(ana, new string('a', 101), "x")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await GravarAsync(ana, "teste.limite", new string('x', 20_001))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await GravarAsync(ana, "teste.limite", new string('x', 20_000))).StatusCode);
        await GravarAsync(ana, "teste.limite", null);
    }
}
