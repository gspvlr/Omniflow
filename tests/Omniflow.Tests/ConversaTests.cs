using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class ConversaTests(ApiFixture api)
{
    private static async Task<long> EnviarAsync(HttpClient cliente, long id, string texto)
    {
        var resposta = await cliente.PostAsJsonAsync($"/solicitacoes/{id}/conversa", new { texto });
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    private static async Task<int> NaoLidasAsync(HttpClient cliente, long id) =>
        (await (await cliente.GetAsync("/solicitacoes/conversas/nao-lidas")).JsonAsync())
            .EnumerateArray()
            .Where(n => n.GetProperty("idSolicitacao").GetInt64() == id)
            .Select(n => n.GetProperty("quantidade").GetInt32())
            .FirstOrDefault();

    [Fact]
    public async Task Solicitante_e_comprador_conversam_e_a_leitura_zera_o_contador()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var id = await Cenario.CriarEnviadaAsync(ana);

        await EnviarAsync(ana, id, "Preciso até sexta, por favor.");
        var conversa = await (await bruno.GetAsync($"/solicitacoes/{id}/conversa")).JsonAsync();
        var mensagem = conversa.GetProperty("mensagens").EnumerateArray().Single();
        Assert.Equal("Preciso até sexta, por favor.", mensagem.GetProperty("texto").GetString());
        Assert.False(mensagem.GetProperty("minha").GetBoolean());
        Assert.Contains(conversa.GetProperty("participantes").EnumerateArray(), p => p.GetProperty("papel").GetString() == "Solicitante");

        var resposta = await EnviarAsync(bruno, id, "Combinado, já estou cotando.");
        Assert.Equal(1, await NaoLidasAsync(ana, id));
        Assert.Equal(0, await NaoLidasAsync(bruno, id));

        var depois = await (await ana.GetAsync($"/solicitacoes/{id}/conversa?depois={resposta - 1}")).JsonAsync();
        Assert.Single(depois.GetProperty("mensagens").EnumerateArray());

        Assert.Equal(HttpStatusCode.NoContent, (await ana.PostAsJsonAsync($"/solicitacoes/{id}/conversa/lidas", new { ateId = resposta })).StatusCode);
        Assert.Equal(0, await NaoLidasAsync(ana, id));
    }

    [Fact]
    public async Task Quem_nao_participa_nao_ve_nem_escreve()
    {
        var id = await Cenario.CriarEnviadaAsync(await api.ClienteAsync("ana"));
        var carla = await api.ClienteAsync("carla");

        Assert.Equal(HttpStatusCode.NotFound, (await carla.GetAsync($"/solicitacoes/{id}/conversa")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await carla.PostAsJsonAsync($"/solicitacoes/{id}/conversa", new { texto = "Oi" })).StatusCode);
    }

    [Fact]
    public async Task Reacao_alterna_e_mencao_fica_gravada_so_para_quem_participa()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var id = await Cenario.CriarEnviadaAsync(ana);
        await EnviarAsync(bruno, id, "Estou cotando.");

        var participantes = (await (await ana.GetAsync($"/solicitacoes/{id}/conversa")).JsonAsync()).GetProperty("participantes");
        var idBruno = participantes.EnumerateArray().Single(p => p.GetProperty("nome").GetString()!.StartsWith("Bruno")).GetProperty("id").GetInt64();
        var envio = await ana.PostAsJsonAsync($"/solicitacoes/{id}/conversa", new { texto = "@Bruno Lima consegue até sexta?", mencionados = new[] { idBruno, 999999L } });
        var idMensagem = (await envio.JsonAsync()).GetProperty("id").GetInt64();
        var rota = $"/solicitacoes/{id}/conversa/{idMensagem}/reacao";

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsJsonAsync(rota, new { emoji = "👍" })).StatusCode);
        var conversa = await (await bruno.GetAsync($"/solicitacoes/{id}/conversa")).JsonAsync();
        var mensagem = conversa.GetProperty("mensagens").EnumerateArray().Single(m => m.GetProperty("id").GetInt64() == idMensagem);
        Assert.Equal(idBruno, mensagem.GetProperty("mencionados").EnumerateArray().Single().GetInt64());
        Assert.Equal("👍", conversa.GetProperty("reacoes").EnumerateArray().Single().GetProperty("emoji").GetString());

        await bruno.PostAsJsonAsync(rota, new { emoji = "❤️" });
        conversa = await (await bruno.GetAsync($"/solicitacoes/{id}/conversa")).JsonAsync();
        Assert.Equal("❤️", conversa.GetProperty("reacoes").EnumerateArray().Single().GetProperty("emoji").GetString());

        await bruno.PostAsJsonAsync(rota, new { emoji = "❤️" });
        conversa = await (await bruno.GetAsync($"/solicitacoes/{id}/conversa")).JsonAsync();
        Assert.Empty(conversa.GetProperty("reacoes").EnumerateArray());

        Assert.Equal(HttpStatusCode.BadRequest, (await bruno.PostAsJsonAsync(rota, new { emoji = "abc" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/conversa/999999/reacao", new { emoji = "👍" })).StatusCode);
    }

    private static MultipartFormDataContent Anexo(string nome, byte[] conteudo, string? texto = null)
    {
        var corpo = new MultipartFormDataContent { { new ByteArrayContent(conteudo), "arquivo", nome } };
        if (texto is not null) corpo.Add(new StringContent(texto), "texto");
        return corpo;
    }

    [Fact]
    public async Task Anexo_vai_sem_texto_e_so_quem_participa_baixa()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var id = await Cenario.CriarEnviadaAsync(ana);
        var conteudo = new byte[] { 37, 80, 68, 70, 45, 49, 46, 52 };

        var envio = await ana.PostAsync($"/solicitacoes/{id}/conversa/anexo", Anexo("Orçamento.PDF", conteudo));
        Assert.Equal(HttpStatusCode.Created, envio.StatusCode);
        var idMensagem = (await envio.JsonAsync()).GetProperty("id").GetInt64();

        var mensagem = (await (await bruno.GetAsync($"/solicitacoes/{id}/conversa")).JsonAsync()).GetProperty("mensagens").EnumerateArray().Single();
        Assert.Equal("Orçamento.PDF", mensagem.GetProperty("anexoNome").GetString());
        Assert.Equal("application/pdf", mensagem.GetProperty("anexoTipo").GetString());
        Assert.Equal(conteudo.Length, mensagem.GetProperty("anexoTamanho").GetInt32());

        var baixado = await bruno.GetAsync($"/solicitacoes/{id}/conversa/{idMensagem}/anexo");
        Assert.Equal("application/pdf", baixado.Content.Headers.ContentType?.MediaType);
        Assert.Equal(conteudo, await baixado.Content.ReadAsByteArrayAsync());

        var carla = await api.ClienteAsync("carla");
        Assert.Equal(HttpStatusCode.NotFound, (await carla.GetAsync($"/solicitacoes/{id}/conversa/{idMensagem}/anexo")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await carla.PostAsync($"/solicitacoes/{id}/conversa/anexo", Anexo("a.pdf", conteudo))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsync($"/solicitacoes/{id}/conversa/anexo", Anexo("pagina.html", conteudo, "veja"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsync($"/solicitacoes/{id}/conversa/anexo", Anexo("disfarcado.pdf", "<html><script>alert(1)</script></html>"u8.ToArray()))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsync($"/solicitacoes/{id}/conversa/anexo", Anexo("vazio.pdf", []))).StatusCode);
    }

    [Fact]
    public async Task Mensagem_vazia_e_recusada()
    {
        var ana = await api.ClienteAsync("ana");
        var id = await Cenario.CriarSolicitacaoAsync(ana);
        var resposta = await ana.PostAsJsonAsync($"/solicitacoes/{id}/conversa", new { texto = "   " });
        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.True((await resposta.Content.ReadFromJsonAsync<JsonElement>()).TryGetProperty("erros", out _));
    }
}
