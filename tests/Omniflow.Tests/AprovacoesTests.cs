using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class AprovacoesTests(ApiFixture api)
{
    private const long Carla = 4;
    private const long Diego = 5;

    private static object Proposta(JsonElement itens, long idFornecedor, decimal precoNotebook, DateTime? validade = null) => new
    {
        idFornecedor,
        condicaoPagamento = "30 dias",
        formaPagamento = "Boleto",
        prazoEntregaDias = 7,
        validade = validade ?? DateTime.Today.AddDays(10),
        valorFrete = 0,
        valorDesconto = 0,
        itens = new object[]
        {
            new { idSolicitacaoItem = itens[0].GetProperty("id").GetInt64(), disponivel = true, quantidade = 3, valorUnitario = precoNotebook, valorDesconto = 500 },
            new { idSolicitacaoItem = itens[1].GetProperty("id").GetInt64(), disponivel = true, quantidade = 3, valorUnitario = 80, valorDesconto = 0 }
        }
    };

    private async Task<(long id, long barata, long cara)> AguardandoEscolhaAsync(HttpClient solicitante, decimal precoBarato = 3000, decimal precoCaro = 4500)
    {
        var id = await Cenario.CriarEnviadaAsync(solicitante);
        var bruno = await api.ClienteAsync("bruno");
        await bruno.PostAsync($"/solicitacoes/{id}/assumir", null);
        var itens = (await (await bruno.GetAsync($"/solicitacoes/{id}")).JsonAsync()).GetProperty("itens");

        var barata = (await (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(itens, 1, precoBarato))).JsonAsync()).GetProperty("id").GetInt64();
        var cara = (await (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(itens, 2, precoCaro))).JsonAsync()).GetProperty("id").GetInt64();
        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsync($"/solicitacoes/{id}/enviar-propostas", null)).StatusCode);
        return (id, barata, cara);
    }

    private static Task<HttpResponseMessage> EscolherAsync(HttpClient cliente, long id, long idCotacao, long idAprovador, string? motivo = null) =>
        cliente.PostAsJsonAsync($"/solicitacoes/{id}/escolher", new { idCotacao, idAprovador, motivo });

    private Task<string?> SituacaoAsync(long id) =>
        api.SqlAsync<string>("SELECT situacao FROM cmp_solicitacao WHERE id = @id", new { id });

    [Fact]
    public async Task Elegiveis_respeitam_departamento_filial_e_valor_com_menor_teto_primeiro()
    {
        var ana = await api.ClienteAsync("ana");
        var (id, barata, cara) = await AguardandoEscolhaAsync(ana);

        var paraBarata = (await (await ana.GetAsync($"/solicitacoes/{id}/aprovadores-elegiveis?idCotacao={barata}")).JsonAsync())
            .EnumerateArray().Select(a => a.GetProperty("idUsuario").GetInt64()).ToList();
        var paraCara = (await (await ana.GetAsync($"/solicitacoes/{id}/aprovadores-elegiveis?idCotacao={cara}")).JsonAsync())
            .EnumerateArray().Select(a => a.GetProperty("idUsuario").GetInt64()).ToList();

        Assert.Equal([Carla, Diego], paraBarata);
        Assert.Equal([Diego], paraCara);
    }

    [Fact]
    public async Task Escolha_exige_motivo_fora_do_menor_valor_e_alcada_suficiente()
    {
        var ana = await api.ClienteAsync("ana");
        var (id, barata, cara) = await AguardandoEscolhaAsync(ana);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await EscolherAsync(ana, id, cara, Diego)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await EscolherAsync(ana, id, cara, Carla, "Melhor garantia")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await EscolherAsync(ana, id, cara, Diego, "Melhor garantia")).StatusCode);

        Assert.Equal("E", await SituacaoAsync(id));
        Assert.Equal(cara, await api.SqlAsync<long>("SELECT id_cotacao_escolhida FROM cmp_solicitacao WHERE id = @id", new { id }));
        Assert.Equal(1, await api.SqlAsync<int>("SELECT count(*) FROM ger_notificacao WHERE id_usuario = @Diego AND link = @link", new { Diego, link = $"/aprovacoes/{id}" }));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await EscolherAsync(ana, id, barata, Carla)).StatusCode);
    }

    [Fact]
    public async Task Proposta_incompleta_mais_barata_nao_conta_como_menor_valor()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var id = await Cenario.CriarEnviadaAsync(ana);
        await bruno.PostAsync($"/solicitacoes/{id}/assumir", null);
        var itens = (await (await bruno.GetAsync($"/solicitacoes/{id}")).JsonAsync()).GetProperty("itens");

        var completa = (await (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(itens, 1, 3000))).JsonAsync()).GetProperty("id").GetInt64();
        var incompleta = Proposta(itens, 2, 2000);
        var semMouse = JsonSerializer.SerializeToNode(incompleta)!;
        semMouse["itens"]![1]!["disponivel"] = false;
        await bruno.PostAsync($"/solicitacoes/{id}/cotacoes", JsonContent.Create(semMouse));
        await bruno.PostAsync($"/solicitacoes/{id}/enviar-propostas", null);

        var propostas = (await (await ana.GetAsync($"/solicitacoes/{id}/cotacoes")).JsonAsync()).EnumerateArray().ToList();
        var marcadas = propostas.Single(p => p.GetProperty("menorValor").GetBoolean());
        Assert.Equal(completa, marcadas.GetProperty("id").GetInt64());
        Assert.Contains(propostas, p => !p.GetProperty("completa").GetBoolean());

        Assert.Equal(HttpStatusCode.NoContent, (await EscolherAsync(ana, id, completa, Carla)).StatusCode);
    }

    [Fact]
    public async Task Ninguem_aprova_a_propria_solicitacao()
    {
        var diego = await api.ClienteAsync("diego");
        var (id, barata, _) = await AguardandoEscolhaAsync(diego);

        var elegiveis = (await (await diego.GetAsync($"/solicitacoes/{id}/aprovadores-elegiveis?idCotacao={barata}")).JsonAsync())
            .EnumerateArray().Select(a => a.GetProperty("idUsuario").GetInt64()).ToList();
        Assert.DoesNotContain(Diego, elegiveis);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await EscolherAsync(diego, id, barata, Diego)).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await EscolherAsync(diego, id, barata, Carla)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await diego.PostAsync($"/solicitacoes/{id}/aprovar", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await (await api.ClienteAsync("carla")).PostAsync($"/solicitacoes/{id}/aprovar", null)).StatusCode);
    }

    [Fact]
    public async Task Aprovador_designado_aprova_e_notifica_solicitante_e_comprador()
    {
        var ana = await api.ClienteAsync("ana");
        var carla = await api.ClienteAsync("carla");
        var (id, barata, _) = await AguardandoEscolhaAsync(ana);
        await EscolherAsync(ana, id, barata, Carla);

        Assert.Contains((await (await carla.GetAsync("/aprovacoes/pendentes")).JsonAsync()).EnumerateArray(),
            p => p.GetProperty("id").GetInt64() == id && !p.GetProperty("comoSuperior").GetBoolean());
        Assert.Equal(HttpStatusCode.OK, (await carla.GetAsync($"/solicitacoes/{id}/cotacoes")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await (await api.ClienteAsync("bruno")).PostAsync($"/solicitacoes/{id}/aprovar", null)).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await carla.PostAsync($"/solicitacoes/{id}/aprovar", null)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await carla.PostAsync($"/solicitacoes/{id}/aprovar", null)).StatusCode);

        Assert.Equal("A", await SituacaoAsync(id));
        Assert.Equal(2, await api.SqlAsync<int>(
            "SELECT count(*) FROM ger_notificacao WHERE titulo = 'Solicitação aprovada' AND link = @link", new { link = $"/solicitacoes/{id}" }));

        var rota = (await (await ana.GetAsync($"/solicitacoes/{id}/aprovacoes")).JsonAsync())[0];
        Assert.Equal("Carla Souza", rota.GetProperty("decididoPor").GetString());
        Assert.Equal(10000m, rota.GetProperty("valorAlcadaSnapshot").GetDecimal());
    }

    [Fact]
    public async Task Superior_com_alcada_decide_no_lugar_e_o_designado_fica_registrado()
    {
        var ana = await api.ClienteAsync("ana");
        var diego = await api.ClienteAsync("diego");
        var (id, barata, _) = await AguardandoEscolhaAsync(ana);
        await EscolherAsync(ana, id, barata, Carla);

        Assert.Contains((await (await diego.GetAsync("/aprovacoes/pendentes")).JsonAsync()).EnumerateArray(),
            p => p.GetProperty("id").GetInt64() == id && p.GetProperty("comoSuperior").GetBoolean());

        Assert.Equal(HttpStatusCode.NoContent, (await diego.PostAsJsonAsync($"/solicitacoes/{id}/aprovar", new { justificativa = "Carla de férias" })).StatusCode);

        var rota = (await (await ana.GetAsync($"/solicitacoes/{id}/aprovacoes")).JsonAsync())[0];
        Assert.Equal(Carla, rota.GetProperty("idAprovador").GetInt64());
        Assert.Equal(Diego, rota.GetProperty("idDecididoPor").GetInt64());
        Assert.Equal("Decidido no lugar do aprovador 4. Carla de férias", await api.SqlAsync<string>(
            "SELECT detalhes FROM ger_log WHERE entidade = 'SOLICITACAO' AND id_registro = @id AND acao = 'APROVACAO'", new { id }));
    }

    [Fact]
    public async Task Alcada_e_revalidada_na_hora_da_decisao()
    {
        var ana = await api.ClienteAsync("ana");
        var (id, barata, _) = await AguardandoEscolhaAsync(ana);
        await EscolherAsync(ana, id, barata, Carla);

        await api.SqlAsync<int>("UPDATE cmp_alcada SET valor_alcada = 5000 WHERE id_usuario = 4 AND id_departamento = 1 AND id_filial = 1");
        try
        {
            var resposta = await (await api.ClienteAsync("carla")).PostAsync($"/solicitacoes/{id}/aprovar", null);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, resposta.StatusCode);
            Assert.Contains("R$", (await resposta.JsonAsync()).GetProperty("detail").GetString());
        }
        finally
        {
            await api.SqlAsync<int>("UPDATE cmp_alcada SET valor_alcada = 10000 WHERE id_usuario = 4 AND id_departamento = 1 AND id_filial = 1");
        }

        Assert.Equal("E", await SituacaoAsync(id));
    }

    [Fact]
    public async Task Reprovacao_reabertura_e_novo_envio_acumulam_niveis()
    {
        var ana = await api.ClienteAsync("ana");
        var carla = await api.ClienteAsync("carla");
        var (id, barata, cara) = await AguardandoEscolhaAsync(ana);
        await EscolherAsync(ana, id, barata, Carla);

        Assert.Equal(HttpStatusCode.BadRequest, (await carla.PostAsJsonAsync($"/solicitacoes/{id}/reprovar", new { justificativa = "" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await carla.PostAsJsonAsync($"/solicitacoes/{id}/reprovar", new { justificativa = "Fornecedor sem histórico" })).StatusCode);
        Assert.Equal("X", await SituacaoAsync(id));

        Assert.Equal(HttpStatusCode.NoContent, (await ana.PostAsync($"/solicitacoes/{id}/reabrir", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await EscolherAsync(ana, id, cara, Diego, "Fornecedor homologado")).StatusCode);

        var rota = (await (await ana.GetAsync($"/solicitacoes/{id}/aprovacoes")).JsonAsync()).EnumerateArray().ToList();
        Assert.Equal(["R", "P"], rota.Select(n => n.GetProperty("situacao").GetString()));
        Assert.Equal([1, 2], rota.Select(n => n.GetProperty("nivel").GetInt32()));
    }

    [Fact]
    public async Task Puxar_de_volta_ignora_o_nivel_e_avisa_o_aprovador()
    {
        var ana = await api.ClienteAsync("ana");
        var (id, barata, _) = await AguardandoEscolhaAsync(ana);
        await EscolherAsync(ana, id, barata, Carla);

        Assert.Equal(HttpStatusCode.NoContent, (await ana.PostAsync($"/solicitacoes/{id}/puxar-de-volta", null)).StatusCode);
        Assert.Equal("S", await SituacaoAsync(id));
        Assert.Equal("I", await api.SqlAsync<string>("SELECT situacao FROM cmp_aprovacao WHERE id_solicitacao = @id", new { id }));
        Assert.Equal(1, await api.SqlAsync<int>(
            "SELECT count(*) FROM ger_notificacao WHERE id_usuario = 4 AND titulo = 'Solicitação retirada da aprovação' AND link = @link", new { link = $"/solicitacoes/{id}" }));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await (await api.ClienteAsync("carla")).PostAsync($"/solicitacoes/{id}/aprovar", null)).StatusCode);

        var historico = (await (await ana.GetAsync($"/solicitacoes/{id}/historico")).JsonAsync()).EnumerateArray()
            .Select(h => h.GetProperty("acao").GetString()).ToList();
        Assert.Equal("PUXADA_DE_VOLTA", historico[^1]);
        Assert.Contains("ENVIO_APROVACAO", historico);
    }
}
