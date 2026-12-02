using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class OrdensTests(ApiFixture api)
{
    private async Task<long> AprovadaAsync()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var id = await Cenario.CriarEnviadaAsync(ana);
        await bruno.PostAsync($"/solicitacoes/{id}/assumir", null);
        var itens = (await (await bruno.GetAsync($"/solicitacoes/{id}")).JsonAsync()).GetProperty("itens");

        var proposta = await (await bruno.PostAsJsonAsync($"/solicitacoes/{id}/cotacoes", new
        {
            idFornecedor = 1,
            condicaoPagamento = "28 dias",
            formaPagamento = "Boleto",
            prazoEntregaDias = 10,
            validade = DateTime.Today.AddDays(15),
            valorFrete = 0,
            valorDesconto = 0,
            itens = new object[]
            {
                new { idSolicitacaoItem = itens[0].GetProperty("id").GetInt64(), disponivel = true, quantidade = 3, valorUnitario = 3000, valorDesconto = 500, marcaModelo = "Dell Latitude" },
                new { idSolicitacaoItem = itens[1].GetProperty("id").GetInt64(), disponivel = false, quantidade = 0, valorUnitario = 0, valorDesconto = 0 }
            }
        })).JsonAsync();

        await bruno.PostAsync($"/solicitacoes/{id}/enviar-propostas", null);
        await ana.PostAsJsonAsync($"/solicitacoes/{id}/escolher", new { idCotacao = proposta.GetProperty("id").GetInt64(), idAprovador = 4 });
        Assert.Equal(HttpStatusCode.NoContent, (await (await api.ClienteAsync("carla")).PostAsync($"/solicitacoes/{id}/aprovar", null)).StatusCode);
        return id;
    }

    private async Task<long> EmitidaAsync(long idSolicitacao)
    {
        var resposta = await (await api.ClienteAsync("bruno")).PostAsJsonAsync($"/solicitacoes/{idSolicitacao}/emitir-oc", new { observacao = "Entregar na portaria" });
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    private async Task<(long idOrdem, string token)> EnviadaAsync()
    {
        var idOrdem = await EmitidaAsync(await AprovadaAsync());
        var envio = await (await (await api.ClienteAsync("bruno")).PostAsync($"/ordens/{idOrdem}/enviar", null)).JsonAsync();
        return (idOrdem, envio.GetProperty("link").GetString()!.Split('/')[^1]);
    }

    private static object RespostaCompleta(JsonElement ordemPublica, decimal quantidade = 3) => new
    {
        recusar = false,
        itens = ordemPublica.GetProperty("itens").EnumerateArray().Select(i => new
        {
            idItem = i.GetProperty("id").GetInt64(),
            quantidadeConfirmada = quantidade,
            prazoEntrega = DateTime.Today.AddDays(5),
            marcaModelo = "Dell Latitude 5450"
        }).ToArray()
    };

    private Task<string?> SituacaoAsync(long idOrdem) =>
        api.SqlAsync<string>("SELECT situacao FROM cmp_ordem WHERE id = @idOrdem", new { idOrdem });

    [Fact]
    public async Task Emissao_copia_so_itens_disponiveis_com_o_valor_aprovado()
    {
        var id = await AprovadaAsync();
        var ana = await api.ClienteAsync("ana");

        Assert.Equal(HttpStatusCode.NotFound, (await ana.PostAsync($"/solicitacoes/{id}/emitir-oc", null)).StatusCode);
        var idOrdem = await EmitidaAsync(id);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await (await api.ClienteAsync("bruno")).PostAsync($"/solicitacoes/{id}/emitir-oc", null)).StatusCode);

        var ordem = await (await ana.GetAsync($"/ordens/{idOrdem}")).JsonAsync();
        Assert.Equal("E", ordem.GetProperty("situacao").GetString());
        Assert.Equal(8500m, ordem.GetProperty("valorTotal").GetDecimal());
        Assert.Equal(8500m, ordem.GetProperty("valorAprovado").GetDecimal());
        Assert.Equal(1, ordem.GetProperty("itens").GetArrayLength());
        Assert.Equal("vendas@alfatech.local", ordem.GetProperty("emailFornecedor").GetString());
        Assert.Equal(DateTime.Today.AddDays(10), ordem.GetProperty("previsaoEntrega").GetDateTime());
        Assert.Equal("O", await api.SqlAsync<string>("SELECT situacao FROM cmp_solicitacao WHERE id = @id", new { id }));
        Assert.Contains((await (await ana.GetAsync("/ordens")).JsonAsync()).EnumerateArray(), o => o.GetProperty("id").GetInt64() == idOrdem);
        Assert.Equal(HttpStatusCode.NotFound, (await (await api.ClienteAsync("carla")).GetAsync($"/ordens/{idOrdem}")).StatusCode);
    }

    private static object Revisao(decimal desconto, decimal frete, long? idAprovador = null, string? motivo = null, string condicao = "28 dias") => new
    {
        emailFornecedor = "vendas@alfatech.local",
        contatoFornecedor = "Marcos",
        condicaoPagamento = condicao,
        formaPagamento = "Boleto",
        valorDesconto = desconto,
        valorFrete = frete,
        previsaoEntrega = DateTime.Today.AddDays(12),
        idAprovador,
        motivoRevisao = motivo
    };

    private Task<decimal> ValorAsync(string coluna, long idOrdem) =>
        api.SqlAsync<decimal>($"SELECT {coluna} FROM cmp_ordem WHERE id = @idOrdem", new { idOrdem });

    [Fact]
    public async Task Ajuste_sem_aumento_salva_direto_e_aumento_vai_para_aprovacao()
    {
        var idOrdem = await EmitidaAsync(await AprovadaAsync());
        var bruno = await api.ClienteAsync("bruno");

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PutAsJsonAsync($"/ordens/{idOrdem}", Revisao(200, 100))).StatusCode);
        Assert.Equal(8400m, await ValorAsync("valor_total", idOrdem));
        Assert.Equal("E", await SituacaoAsync(idOrdem));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PutAsJsonAsync($"/ordens/{idOrdem}", Revisao(0, 300))).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PutAsJsonAsync($"/ordens/{idOrdem}", Revisao(0, 300, 3, "Frete expresso"))).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PutAsJsonAsync($"/ordens/{idOrdem}", Revisao(0, 30000, 4, "Frete expresso"))).StatusCode);

        var elegiveis = (await (await bruno.GetAsync($"/ordens/{idOrdem}/aprovadores-elegiveis?valor=8800")).JsonAsync()).EnumerateArray().ToList();
        Assert.Contains(elegiveis, a => a.GetProperty("idUsuario").GetInt64() == 4);
        Assert.DoesNotContain(elegiveis, a => a.GetProperty("idUsuario").GetInt64() == 3);

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PutAsJsonAsync($"/ordens/{idOrdem}", Revisao(0, 300, 4, "Frete expresso"))).StatusCode);
        Assert.Equal("A", await SituacaoAsync(idOrdem));
        Assert.Equal(8800m, await ValorAsync("valor_total", idOrdem));
        Assert.Equal(8500m, await ValorAsync("valor_aprovado", idOrdem));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PostAsync($"/ordens/{idOrdem}/enviar", null)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PutAsJsonAsync($"/ordens/{idOrdem}", Revisao(0, 0))).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PostAsync($"/ordens/{idOrdem}/revisao/aprovar", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await (await api.ClienteAsync("ana")).PostAsync($"/ordens/{idOrdem}/revisao/aprovar", null)).StatusCode);

        var ordem = await (await bruno.GetAsync($"/ordens/{idOrdem}")).JsonAsync();
        Assert.Equal("P", ordem.GetProperty("revisaoSituacao").GetString());
        Assert.Equal("Carla Souza", ordem.GetProperty("revisaoAprovador").GetString());

        var pendentes = (await (await (await api.ClienteAsync("carla")).GetAsync("/ordens/revisoes-pendentes")).JsonAsync()).EnumerateArray().ToList();
        var pendente = Assert.Single(pendentes, p => p.GetProperty("idOrdem").GetInt64() == idOrdem);
        Assert.Equal(8500m, pendente.GetProperty("valorAnterior").GetDecimal());
        Assert.Equal(8800m, pendente.GetProperty("valor").GetDecimal());
        Assert.Equal("Frete expresso", pendente.GetProperty("motivo").GetString());
        Assert.Equal(1, await api.SqlAsync<int>(
            "SELECT count(*) FROM ger_notificacao WHERE id_usuario = 4 AND titulo = 'Revisão de OC para aprovar' AND mensagem LIKE @numero",
            new { numero = $"OC-{ordem.GetProperty("numero").GetInt64():D6}%" }));
    }

    [Fact]
    public async Task Aprovacao_da_revisao_vira_o_novo_valor_aprovado()
    {
        var idOrdem = await EmitidaAsync(await AprovadaAsync());
        var bruno = await api.ClienteAsync("bruno");
        await bruno.PutAsJsonAsync($"/ordens/{idOrdem}", Revisao(0, 300, 4, "Frete expresso"));

        Assert.Equal(HttpStatusCode.NoContent, (await (await api.ClienteAsync("carla")).PostAsync($"/ordens/{idOrdem}/revisao/aprovar", null)).StatusCode);
        Assert.Equal("E", await SituacaoAsync(idOrdem));
        Assert.Equal(8800m, await ValorAsync("valor_aprovado", idOrdem));
        Assert.Equal(HttpStatusCode.NotFound, (await (await api.ClienteAsync("carla")).PostAsync($"/ordens/{idOrdem}/revisao/aprovar", null)).StatusCode);

        var ordem = await (await bruno.GetAsync($"/ordens/{idOrdem}")).JsonAsync();
        Assert.Equal("Carla Souza", ordem.GetProperty("aprovadoPor").GetString());
        var acoes = (await (await bruno.GetAsync($"/ordens/{idOrdem}/historico")).JsonAsync()).EnumerateArray().Select(h => h.GetProperty("acao").GetString()).ToList();
        Assert.Contains("REVISAO_ENVIADA", acoes);
        Assert.Contains("REVISAO_APROVADA", acoes);
        Assert.Equal(HttpStatusCode.OK, (await bruno.PostAsync($"/ordens/{idOrdem}/enviar", null)).StatusCode);
    }

    [Fact]
    public async Task Reprovacao_da_revisao_restaura_as_condicoes_anteriores()
    {
        var idOrdem = await EmitidaAsync(await AprovadaAsync());
        var bruno = await api.ClienteAsync("bruno");
        var antes = await (await bruno.GetAsync($"/ordens/{idOrdem}")).JsonAsync();
        await bruno.PutAsJsonAsync($"/ordens/{idOrdem}", Revisao(0, 300, 4, "Frete expresso", "60 dias"));

        var diego = await api.ClienteAsync("diego");
        Assert.Equal(HttpStatusCode.BadRequest, (await diego.PostAsJsonAsync($"/ordens/{idOrdem}/revisao/reprovar", new { justificativa = "" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await diego.PostAsJsonAsync($"/ordens/{idOrdem}/revisao/reprovar", new { justificativa = "Frete caro demais" })).StatusCode);

        var depois = await (await bruno.GetAsync($"/ordens/{idOrdem}")).JsonAsync();
        Assert.Equal("E", depois.GetProperty("situacao").GetString());
        Assert.Equal(8500m, depois.GetProperty("valorTotal").GetDecimal());
        Assert.Equal(8500m, depois.GetProperty("valorAprovado").GetDecimal());
        Assert.Equal(0m, depois.GetProperty("valorFrete").GetDecimal());
        Assert.Equal(antes.GetProperty("condicaoPagamento").GetString(), depois.GetProperty("condicaoPagamento").GetString());
        Assert.Equal(antes.GetProperty("previsaoEntrega").GetDateTime(), depois.GetProperty("previsaoEntrega").GetDateTime());
        Assert.Equal(antes.GetProperty("observacao").GetString(), depois.GetProperty("observacao").GetString());
        Assert.Equal("R", depois.GetProperty("revisaoSituacao").GetString());
        Assert.Equal("Frete caro demais", depois.GetProperty("revisaoJustificativa").GetString());

        var reprovacao = (await (await bruno.GetAsync($"/ordens/{idOrdem}/historico")).JsonAsync()).EnumerateArray()
            .Single(h => h.GetProperty("acao").GetString() == "REVISAO_REPROVADA");
        Assert.Contains("Decidido no lugar do aprovador 4", reprovacao.GetProperty("detalhes").GetString());
    }

    [Fact]
    public async Task Envio_guarda_so_o_hash_e_reenvio_revoga_o_link_anterior()
    {
        var antes = api.Emails.Enviados.Count;
        var (idOrdem, token) = await EnviadaAsync();
        var publico = api.CreateClient();

        var email = api.Emails.Enviados.Skip(antes).Single();
        Assert.Equal("vendas@alfatech.local", email.Para);
        Assert.Contains(token, email.Html);
        Assert.Equal("F", await SituacaoAsync(idOrdem));
        Assert.Equal(0, await api.SqlAsync<int>("SELECT count(*) FROM cmp_ordem_link WHERE token_hash = @token", new { token }));

        var reenvio = await (await (await api.ClienteAsync("bruno")).PostAsync($"/ordens/{idOrdem}/enviar", null)).JsonAsync();
        var novoToken = reenvio.GetProperty("link").GetString()!.Split('/')[^1];
        Assert.True(reenvio.GetProperty("emailEnviado").GetBoolean());

        Assert.Equal(HttpStatusCode.NotFound, (await publico.GetAsync($"/publico/oc/{token}")).StatusCode);
        var ordem = await (await publico.GetAsync($"/publico/oc/{novoToken}")).JsonAsync();
        Assert.False(ordem.GetProperty("respondida").GetBoolean());
        Assert.Equal("Matriz Curitiba", ordem.GetProperty("filialNome").GetString());
        Assert.Equal(1, ordem.GetProperty("itens").GetArrayLength());
    }

    [Fact]
    public async Task Envio_por_whatsapp_gera_link_sem_email_e_fica_no_historico()
    {
        var idOrdem = await EmitidaAsync(await AprovadaAsync());
        var bruno = await api.ClienteAsync("bruno");
        var antes = api.Emails.Enviados.Count;

        var envio = await (await bruno.PostAsJsonAsync($"/ordens/{idOrdem}/enviar", new { canal = "whatsapp" })).JsonAsync();
        var token = envio.GetProperty("link").GetString()!.Split('/')[^1];

        Assert.Equal(antes, api.Emails.Enviados.Count);
        Assert.Equal("F", await SituacaoAsync(idOrdem));
        Assert.Equal(HttpStatusCode.OK, (await api.CreateClient().GetAsync($"/publico/oc/{token}")).StatusCode);

        var ordem = await (await bruno.GetAsync($"/ordens/{idOrdem}")).JsonAsync();
        Assert.Equal("Carla Souza", ordem.GetProperty("aprovadoPor").GetString());
        Assert.False(string.IsNullOrEmpty(ordem.GetProperty("filialCnpj").GetString()));

        var historico = (await (await bruno.GetAsync($"/ordens/{idOrdem}/historico")).JsonAsync()).EnumerateArray().ToList();
        Assert.Contains(historico, h => (h.GetProperty("detalhes").GetString() ?? "").Contains("WhatsApp"));

        Assert.Equal(HttpStatusCode.UnprocessableEntity,
            (await bruno.PostAsJsonAsync($"/ordens/{idOrdem}/enviar", new { canal = "pombo" })).StatusCode);
    }

    [Fact]
    public async Task Fornecedor_confirma_tudo_e_o_solicitante_recebe()
    {
        var (idOrdem, token) = await EnviadaAsync();
        var publico = api.CreateClient();
        var ordemPublica = await (await publico.GetAsync($"/publico/oc/{token}")).JsonAsync();

        var resposta = await publico.PostAsJsonAsync($"/publico/oc/{token}/resposta", RespostaCompleta(ordemPublica));
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        Assert.Equal("C", (await resposta.JsonAsync()).GetProperty("situacao").GetString());
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await publico.PostAsJsonAsync($"/publico/oc/{token}/resposta", RespostaCompleta(ordemPublica))).StatusCode);

        Assert.Equal(2, await api.SqlAsync<int>(
            "SELECT count(*) FROM ger_notificacao WHERE titulo = 'Fornecedor confirmou a OC' AND link = @link", new { link = $"/ordens/{idOrdem}" }));
        Assert.StartsWith("FORNECEDOR", await api.SqlAsync<string>(
            "SELECT origem FROM ger_log WHERE entidade = 'ORDEM' AND id_registro = @idOrdem AND acao = 'RESPOSTA_FORNECEDOR_C'", new { idOrdem }));

        Assert.Equal(HttpStatusCode.NoContent, (await (await api.ClienteAsync("ana")).PostAsync($"/ordens/{idOrdem}/receber", null)).StatusCode);
        Assert.Equal("R", await SituacaoAsync(idOrdem));
        Assert.NotNull(await api.SqlAsync<DateTime?>(
            "SELECT s.data_conclusao FROM cmp_solicitacao s JOIN cmp_ordem o ON o.id_solicitacao = s.id WHERE o.id = @idOrdem", new { idOrdem }));
    }

    [Fact]
    public async Task Divergencia_precisa_ser_aceita_pelo_comprador_antes_do_recebimento()
    {
        var (idOrdem, token) = await EnviadaAsync();
        var publico = api.CreateClient();
        var ordemPublica = await (await publico.GetAsync($"/publico/oc/{token}")).JsonAsync();

        var resposta = await publico.PostAsJsonAsync($"/publico/oc/{token}/resposta", RespostaCompleta(ordemPublica, quantidade: 2));
        Assert.Equal("D", (await resposta.JsonAsync()).GetProperty("situacao").GetString());

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await (await api.ClienteAsync("ana")).PostAsync($"/ordens/{idOrdem}/receber", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await (await api.ClienteAsync("bruno")).PostAsync($"/ordens/{idOrdem}/aceitar-divergencia", null)).StatusCode);
        Assert.Equal("C", await SituacaoAsync(idOrdem));
        Assert.Equal(2m, await api.SqlAsync<decimal>("SELECT quantidade_confirmada FROM cmp_ordem_item WHERE id_ordem = @idOrdem", new { idOrdem }));
    }

    [Fact]
    public async Task Recusa_e_cancelamento_liberam_nova_emissao()
    {
        var (idOrdem, token) = await EnviadaAsync();
        var publico = api.CreateClient();
        var bruno = await api.ClienteAsync("bruno");

        Assert.Equal(HttpStatusCode.BadRequest, (await publico.PostAsJsonAsync($"/publico/oc/{token}/resposta", new { recusar = true, motivo = "" })).StatusCode);
        var recusa = await publico.PostAsJsonAsync($"/publico/oc/{token}/resposta", new { recusar = true, motivo = "Sem estoque" });
        Assert.Equal("N", (await recusa.JsonAsync()).GetProperty("situacao").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsJsonAsync($"/ordens/{idOrdem}/cancelar", new { motivo = "Fornecedor sem estoque" })).StatusCode);
        Assert.Equal("X", await SituacaoAsync(idOrdem));
        Assert.Equal(HttpStatusCode.NotFound, (await publico.GetAsync($"/publico/oc/{token}")).StatusCode);

        var idSolicitacao = await api.SqlAsync<long>("SELECT id_solicitacao FROM cmp_ordem WHERE id = @idOrdem", new { idOrdem });
        Assert.Equal("A", await api.SqlAsync<string>("SELECT situacao FROM cmp_solicitacao WHERE id = @idSolicitacao", new { idSolicitacao }));
        Assert.NotEqual(idOrdem, await EmitidaAsync(idSolicitacao));
    }

    [Fact]
    public async Task Link_expirado_ou_inexistente_nao_abre()
    {
        var (idOrdem, token) = await EnviadaAsync();
        await api.SqlAsync<int>("UPDATE cmp_ordem_link SET expira_em = now() - interval '1 minute' WHERE id_ordem = @idOrdem", new { idOrdem });

        var expirado = await api.CreateClient().GetAsync($"/publico/oc/{token}");
        Assert.Equal(HttpStatusCode.NotFound, expirado.StatusCode);
        Assert.Contains("expirou", (await expirado.JsonAsync()).GetProperty("detail").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await api.CreateClient().GetAsync("/publico/oc/token-que-nao-existe")).StatusCode);
    }
}
