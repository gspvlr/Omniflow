using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class CotacoesTests(ApiFixture api)
{
    private static object Proposta(JsonElement solicitacao, long idFornecedor, decimal precoNotebook, decimal desconto = 0, decimal frete = 0, bool mouseDisponivel = true)
    {
        var itens = solicitacao.GetProperty("itens");
        return new
        {
            idFornecedor,
            condicaoPagamento = "30/60 dias",
            formaPagamento = "Boleto",
            prazoEntregaDias = 10,
            validade = DateTime.Today.AddDays(15),
            valorFrete = frete,
            valorDesconto = desconto,
            itens = new object[]
            {
                new { idSolicitacaoItem = itens[0].GetProperty("id").GetInt64(), disponivel = true, quantidade = 3, valorUnitario = precoNotebook, valorDesconto = 500, marcaModelo = "Dell Latitude" },
                new { idSolicitacaoItem = itens[1].GetProperty("id").GetInt64(), disponivel = mouseDisponivel, quantidade = 3, valorUnitario = 80, valorDesconto = 0 }
            }
        };
    }

    private async Task<(HttpClient bruno, long id, JsonElement solicitacao)> EmCotacaoAsync()
    {
        var id = await Cenario.CriarEnviadaAsync(await api.ClienteAsync("ana"));
        var bruno = await api.ClienteAsync("bruno");
        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsync($"/solicitacoes/{id}/assumir", null)).StatusCode);
        return (bruno, id, await (await bruno.GetAsync($"/solicitacoes/{id}")).JsonAsync());
    }

    [Fact]
    public async Task Fila_mostra_aguardando_da_filial_e_assumir_e_exclusivo()
    {
        var id = await Cenario.CriarEnviadaAsync(await api.ClienteAsync("ana"));
        var bruno = await api.ClienteAsync("bruno");
        var admin = await api.ClienteAsync("admin");

        var fila = await (await bruno.GetAsync("/cotacoes/fila")).JsonAsync();
        Assert.Contains(fila.EnumerateArray(), s => s.GetProperty("id").GetInt64() == id);
        Assert.Empty((await (await (await api.ClienteAsync("ana")).GetAsync("/cotacoes/fila")).JsonAsync()).EnumerateArray());

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsync($"/solicitacoes/{id}/assumir", null)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PostAsync($"/solicitacoes/{id}/assumir", null)).StatusCode);

        var solicitacao = await (await bruno.GetAsync($"/solicitacoes/{id}")).JsonAsync();
        Assert.Equal("Q", solicitacao.GetProperty("situacao").GetString());
        Assert.Equal("Bruno Lima", solicitacao.GetProperty("comprador").GetString());
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 1, 4500))).StatusCode);
    }

    [Fact]
    public async Task Redistribuir_so_pelo_comprador_ou_superior_e_para_quem_compra_na_filial()
    {
        var (bruno, id, _) = await EmCotacaoAsync();
        var admin = await api.ClienteAsync("admin");
        var ana = await api.ClienteAsync("ana");

        Assert.Equal(HttpStatusCode.Forbidden, (await ana.PostAsJsonAsync("/cotacoes/redistribuir", new { ids = new[] { id }, idComprador = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PostAsJsonAsync("/cotacoes/redistribuir", new { ids = new[] { id }, idComprador = 2 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await bruno.PostAsJsonAsync("/cotacoes/redistribuir", new { ids = Array.Empty<long>(), idComprador = 1 })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsJsonAsync("/cotacoes/redistribuir", new { ids = new[] { id }, idComprador = 1 })).StatusCode);
        Assert.Equal(1L, await api.SqlAsync<long>("SELECT id_comprador FROM cmp_solicitacao WHERE id = @id", new { id }));
        Assert.Equal("Bruno Lima → Administrador", await api.SqlAsync<string>(
            "SELECT detalhes FROM ger_log WHERE entidade = 'SOLICITACAO' AND id_registro = @id AND acao = 'REDISTRIBUIDA'", new { id }));

        Assert.Equal(HttpStatusCode.Forbidden, (await bruno.PostAsJsonAsync("/cotacoes/redistribuir", new { ids = new[] { id }, idComprador = 3 })).StatusCode);
        var compradores = (await (await admin.GetAsync("/cotacoes/compradores")).JsonAsync()).EnumerateArray().Select(c => c.GetProperty("nome").GetString()).ToList();
        Assert.Contains("Bruno Lima", compradores);
        Assert.DoesNotContain("Ana Ribeiro", compradores);
    }

    [Fact]
    public async Task Proposta_exige_pagamento_prazo_e_validade()
    {
        var (bruno, id, solicitacao) = await EmCotacaoAsync();
        var item = solicitacao.GetProperty("itens").EnumerateArray()
            .Select(i => new { idSolicitacaoItem = i.GetProperty("id").GetInt64(), disponivel = true, quantidade = 1, valorUnitario = 10, valorDesconto = 0 })
            .ToArray();

        var resposta = await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", new { idFornecedor = 1, valorFrete = 0, valorDesconto = 0, itens = item });

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        var erros = await resposta.Content.ReadAsStringAsync();
        Assert.Contains("condição de pagamento", erros);
        Assert.Contains("forma de pagamento", erros);
        Assert.Contains("prazo de entrega", erros);
        Assert.Contains("validade da proposta", erros);
    }

    [Fact]
    public async Task Proposta_calcula_totais_no_servidor_e_valida_regras()
    {
        var (bruno, id, solicitacao) = await EmCotacaoAsync();

        var criada = await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 1, 4500, desconto: 240, frete: 100));
        Assert.Equal(HttpStatusCode.Created, criada.StatusCode);
        var corpo = await criada.JsonAsync();
        Assert.Equal(13100m, corpo.GetProperty("valorTotal").GetDecimal());

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 1, 4000))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 2, 0))).StatusCode);

        var idCotacao = corpo.GetProperty("id").GetInt64();
        var editada = await bruno.PutAsJsonAsync($"/cotacoes/{idCotacao}", Proposta(solicitacao, 1, 4400, mouseDisponivel: false));
        Assert.Equal(HttpStatusCode.OK, editada.StatusCode);
        Assert.Equal(12700m, (await editada.JsonAsync()).GetProperty("valorTotal").GetDecimal());

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.DeleteAsync($"/cotacoes/{idCotacao}")).StatusCode);
        Assert.Equal(0, await api.SqlAsync<int>("SELECT count(*) FROM cmp_cotacao WHERE id_solicitacao = @id", new { id }));
    }

    [Fact]
    public async Task Envio_das_propostas_libera_comparacao_para_o_solicitante()
    {
        var ana = await api.ClienteAsync("ana");
        var (bruno, id, solicitacao) = await EmCotacaoAsync();

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PostAsync($"/solicitacoes/{id}/enviar-propostas", null)).StatusCode);

        await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 1, 4500));
        await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 2, 4200));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ana.GetAsync($"/solicitacoes/{id}/cotacoes")).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsync($"/solicitacoes/{id}/enviar-propostas", null)).StatusCode);
        Assert.Equal("S", await api.SqlAsync<string>("SELECT situacao FROM cmp_solicitacao WHERE id = @id", new { id }));
        Assert.Equal(1, await api.SqlAsync<int>("SELECT count(*) FROM ger_notificacao WHERE id_usuario = 2 AND link = @link", new { link = $"/solicitacoes/{id}" }));

        var propostas = (await (await ana.GetAsync($"/solicitacoes/{id}/cotacoes")).JsonAsync()).EnumerateArray().ToList();
        Assert.Equal(2, propostas.Count);
        Assert.Equal("Beta Equip", propostas[0].GetProperty("fornecedor").GetString());
        Assert.Equal(2, propostas[0].GetProperty("itens").GetArrayLength());
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 3, 4000))).StatusCode);
    }

    [Fact]
    public async Task Solicitante_pede_mais_cotacoes_e_comprador_pode_devolver_a_fila()
    {
        var ana = await api.ClienteAsync("ana");
        var (bruno, id, solicitacao) = await EmCotacaoAsync();
        await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 1, 4500));
        await bruno.PostAsync($"/solicitacoes/{id}/enviar-propostas", null);

        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsJsonAsync($"/solicitacoes/{id}/pedir-cotacoes", new { motivo = "" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await ana.PostAsJsonAsync($"/solicitacoes/{id}/pedir-cotacoes", new { motivo = "Cotar mais um fornecedor" })).StatusCode);
        Assert.Equal(1, await api.SqlAsync<int>("SELECT count(*) FROM ger_notificacao WHERE id_usuario = 3 AND titulo = 'Solicitante pediu mais cotações' AND link = @link", new { link = $"/cotacoes/{id}" }));

        Assert.Equal(HttpStatusCode.Created, (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", Proposta(solicitacao, 3, 4300))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/devolver", new { motivo = "Saio de férias" })).StatusCode);
        Assert.Equal("C", await api.SqlAsync<string>("SELECT situacao FROM cmp_solicitacao WHERE id = @id", new { id }));
        Assert.Null(await api.SqlAsync<long?>("SELECT id_comprador FROM cmp_solicitacao WHERE id = @id", new { id }));

        Assert.Equal("CRIACAO,ENVIO,ASSUMIDA,PROPOSTA_INCLUIDA,PROPOSTAS_ENVIADAS,MAIS_COTACOES,PROPOSTA_INCLUIDA,DEVOLVIDA_FILA",
            await api.SqlAsync<string>("SELECT string_agg(acao, ',' ORDER BY id) FROM ger_log WHERE entidade = 'SOLICITACAO' AND id_registro = @id", new { id }));
    }
}
