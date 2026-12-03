using System.Net;

namespace Omniflow.Tests;

[Collection("api")]
public class InsigniasTests(ApiFixture api)
{
    [Fact]
    public async Task Insignias_sao_apuradas_concedidas_uma_vez_e_marcadas_como_vistas()
    {
        var cliente = await api.ClienteAsync("ana");
        var primeira = (await (await cliente.GetAsync("/insignias/minhas")).JsonAsync()).EnumerateArray().ToList();
        Assert.Equal(15, primeira.Count);

        var pedido = primeira.Single(i => i.GetProperty("chave").GetString() == "primeiro-pedido");
        Assert.True(pedido.GetProperty("conquistada").GetBoolean());
        Assert.True(pedido.GetProperty("nova").GetBoolean());

        var secreta = primeira.Single(i => i.GetProperty("chave").GetString() == "clube-do-milhao");
        Assert.Equal("???", secreta.GetProperty("nome").GetString());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, secreta.GetProperty("regra").ValueKind);

        Assert.Equal(HttpStatusCode.NoContent, (await cliente.PostAsync("/insignias/minhas/vistas", null)).StatusCode);
        var depois = (await (await cliente.GetAsync("/insignias/minhas")).JsonAsync()).EnumerateArray().ToList();
        Assert.DoesNotContain(depois, i => i.GetProperty("nova").GetBoolean());
        Assert.Equal(primeira.Count(i => i.GetProperty("conquistada").GetBoolean()), depois.Count(i => i.GetProperty("conquistada").GetBoolean()));
    }
}
