using System.Net;
using System.Net.Http.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class InsigniasTests(ApiFixture api)
{
    [Fact]
    public async Task Apuracao_roda_todas_as_regras_e_concessao_manual_aparece_como_nova()
    {
        var admin = await api.ClienteAsync("admin");
        var catalogo = await (await admin.GetAsync("/insignias")).JsonAsync();
        Assert.True(catalogo.GetProperty("podeAdministrar").GetBoolean());
        Assert.True(catalogo.GetProperty("insignias").GetArrayLength() >= 85);

        Assert.Equal(HttpStatusCode.OK, (await admin.PostAsync("/insignias/apurar", null)).StatusCode);

        var ana = await api.ClienteAsync("ana");
        Assert.Equal(HttpStatusCode.OK, (await ana.PostAsync("/insignias/minhas/conferir", null)).StatusCode);
        var meu = (await (await ana.GetAsync("/insignias/minhas/catalogo")).JsonAsync()).EnumerateArray().ToList();
        Assert.DoesNotContain(meu, i => i.GetProperty("chave").GetString() == "no-bolso");
        Assert.Contains(meu, i => i.GetProperty("chave").GetString() == "dev" && i.GetProperty("nome").GetString() == "???");
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.PostAsync("/insignias/apurar", null)).StatusCode);

        var idAna = (await (await ana.GetAsync("/auth/eu")).JsonAsync()).GetProperty("id").GetInt64();
        var concedida = await admin.PostAsJsonAsync("/insignias/dev/concessoes", new { idUsuario = idAna, motivo = "Ajudou a construir o Omniflow" });
        Assert.Equal(HttpStatusCode.NoContent, concedida.StatusCode);

        var minhas = (await (await ana.GetAsync("/insignias/minhas")).JsonAsync()).EnumerateArray().ToList();
        Assert.Contains(minhas, m => m.GetProperty("insignia").GetProperty("chave").GetString() == "dev" && m.GetProperty("nova").GetBoolean());

        await ana.PostAsync("/insignias/minhas/vistas", null);
        var depois = (await (await ana.GetAsync("/insignias/minhas")).JsonAsync()).EnumerateArray().ToList();
        Assert.DoesNotContain(depois, m => m.GetProperty("nova").GetBoolean());

        var status = await (await ana.GetAsync("/insignias/checkin")).JsonAsync();
        Assert.True(status.TryGetProperty("sequencia", out _));
    }
}
