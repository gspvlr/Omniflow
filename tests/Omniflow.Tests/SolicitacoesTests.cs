using System.Net;
using System.Net.Http.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class SolicitacoesTests(ApiFixture api)
{
    [Fact]
    public async Task Login_com_senha_errada_retorna_401()
    {
        var resposta = await api.CreateClient().PostAsJsonAsync("/auth/login", new { login = "ana", senha = "errada" });
        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
    }

    [Fact]
    public async Task Sem_token_retorna_401()
    {
        var resposta = await api.CreateClient().GetAsync("/solicitacoes");
        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
    }

    [Fact]
    public async Task Usuario_logado_traz_permissoes_por_filial()
    {
        var eu = await (await (await api.ClienteAsync("ana")).GetAsync("/auth/eu")).JsonAsync();
        Assert.Equal("Ana Ribeiro", eu.GetProperty("nome").GetString());
        Assert.Equal(1, eu.GetProperty("permissoes").GetArrayLength());
    }

    [Fact]
    public async Task Dados_invalidos_retornam_erros_por_campo()
    {
        var ana = await api.ClienteAsync("ana");
        var resposta = await ana.PostAsJsonAsync("/solicitacoes", new
        {
            titulo = "",
            idDepartamento = 1,
            idFilial = 1,
            prioridade = "X",
            dataNecessidade = DateTime.Today.AddDays(-1),
            itens = Array.Empty<object>()
        });

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        var erros = (await resposta.JsonAsync()).GetProperty("erros");
        foreach (var campo in new[] { "Dados.Titulo", "Dados.Prioridade", "Dados.DataNecessidade", "Dados.Itens" })
            Assert.True(erros.TryGetProperty(campo, out _), campo);
    }

    [Fact]
    public async Task Json_malformado_retorna_400_e_nao_500()
    {
        var ana = await api.ClienteAsync("ana");
        var corpo = new ByteArrayContent([0x7B, 0x22, 0x74, 0x69, 0x74, 0x75, 0x6C, 0x6F, 0x22, 0x3A, 0x22, 0xE9, 0x22, 0x7D]);
        corpo.Headers.ContentType = new("application/json");

        var resposta = await ana.PostAsync("/solicitacoes", corpo);

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal("Os dados enviados não estão no formato esperado.", (await resposta.JsonAsync()).GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Nao_cria_em_filial_sem_permissao()
    {
        var ana = await api.ClienteAsync("ana");
        var resposta = await ana.PostAsJsonAsync("/solicitacoes", Cenario.Solicitacao(idFilial: 2));
        Assert.Equal(HttpStatusCode.Forbidden, resposta.StatusCode);
    }

    [Fact]
    public async Task Rascunho_so_o_solicitante_ve_e_edita()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var id = await Cenario.CriarSolicitacaoAsync(ana);

        Assert.Equal(HttpStatusCode.NotFound, (await bruno.GetAsync($"/solicitacoes/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bruno.PutAsJsonAsync($"/solicitacoes/{id}", Cenario.Solicitacao())).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await ana.PutAsJsonAsync($"/solicitacoes/{id}", Cenario.Solicitacao("Notebooks e mouses"))).StatusCode);

        var detalhe = await (await ana.GetAsync($"/solicitacoes/{id}")).JsonAsync();
        Assert.Equal("Notebooks e mouses", detalhe.GetProperty("titulo").GetString());
        Assert.Equal(2, detalhe.GetProperty("itens").GetArrayLength());
        Assert.Equal("UN", detalhe.GetProperty("itens")[0].GetProperty("unidade").GetString());
    }

    [Fact]
    public async Task Item_guarda_link_e_foto_de_referencia()
    {
        var ana = await api.ClienteAsync("ana");
        var foto = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
        object Dados(string link) => new
        {
            titulo = "Cadeira com referência",
            idDepartamento = 1,
            idFilial = 1,
            prioridade = "NORMAL",
            dataNecessidade = DateTime.Today.AddDays(5),
            itens = new object[] { new { descricao = "Cadeira ergonômica", quantidade = 2, unidade = "UN", link, imagem = foto } }
        };

        var id = await Cenario.CriarSolicitacaoAsync(ana, Dados("https://loja.exemplo/cadeira"));
        var item = (await (await ana.GetAsync($"/solicitacoes/{id}")).JsonAsync()).GetProperty("itens")[0];
        Assert.Equal("https://loja.exemplo/cadeira", item.GetProperty("link").GetString());
        Assert.Equal(foto, item.GetProperty("imagem").GetString());

        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsJsonAsync("/solicitacoes", Dados("javascript:alert(1)"))).StatusCode);
    }

    [Fact]
    public async Task Envio_vai_para_fila_notifica_compradores_e_trava_edicao()
    {
        var ana = await api.ClienteAsync("ana");
        var id = await Cenario.CriarEnviadaAsync(ana);

        Assert.Equal("C", await api.SqlAsync<string>("SELECT situacao FROM cmp_solicitacao WHERE id = @id", new { id }));
        Assert.Equal(2, await api.SqlAsync<int>("SELECT count(*) FROM ger_notificacao WHERE link = @link", new { link = $"/cotacoes/{id}" }));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ana.PostAsync($"/solicitacoes/{id}/enviar", null)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ana.PutAsJsonAsync($"/solicitacoes/{id}", Cenario.Solicitacao())).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await (await api.ClienteAsync("bruno")).GetAsync($"/solicitacoes/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await (await api.ClienteAsync("carla")).GetAsync($"/solicitacoes/{id}")).StatusCode);
    }

    [Fact]
    public async Task Cancelamento_exige_motivo_e_registra_trilha()
    {
        var ana = await api.ClienteAsync("ana");
        var id = await Cenario.CriarSolicitacaoAsync(ana);
        await ana.PutAsJsonAsync($"/solicitacoes/{id}", Cenario.Solicitacao("Ajustada"));
        await ana.PostAsync($"/solicitacoes/{id}/enviar", null);

        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsJsonAsync($"/solicitacoes/{id}/cancelar", new { motivo = "" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await ana.PostAsJsonAsync($"/solicitacoes/{id}/cancelar", new { motivo = "Compra adiada" })).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ana.PostAsJsonAsync($"/solicitacoes/{id}/cancelar", new { motivo = "x" })).StatusCode);

        Assert.Equal("K", await api.SqlAsync<string>("SELECT situacao FROM cmp_solicitacao WHERE id = @id", new { id }));
        Assert.Equal("CRIACAO,ALTERACAO,ENVIO,CANCELAMENTO", await api.SqlAsync<string>(
            "SELECT string_agg(acao, ',' ORDER BY id) FROM ger_log WHERE entidade = 'SOLICITACAO' AND id_registro = @id", new { id }));
    }
}
