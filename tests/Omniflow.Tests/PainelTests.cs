using System.Net;
using System.Net.Http.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class PainelTests(ApiFixture api)
{
    [Fact]
    public async Task Painel_traz_a_solicitacao_com_categoria_e_orcamentos_e_exige_o_modulo()
    {
        var ana = await api.ClienteAsync("ana");
        var id = await Cenario.CriarSolicitacaoAsync(ana, new
        {
            titulo = "Luvas para a expedição",
            justificativa = "Reposição",
            idDepartamento = 6,
            idFilial = 1,
            centroCusto = "LOG-001",
            prioridade = "NORMAL",
            dataNecessidade = DateTime.Today.AddDays(5),
            itens = new object[] { new { descricao = "Luva de vaqueta", quantidade = 20, unidade = "PAR", idCategoria = 5 } }
        });

        var detalhe = await (await ana.GetAsync($"/solicitacoes/{id}")).JsonAsync();
        Assert.Equal("EPI e segurança", detalhe.GetProperty("itens")[0].GetProperty("categoria").GetString());

        var painel = await (await (await api.ClienteAsync("admin")).GetAsync("/painel")).JsonAsync();
        Assert.True(painel.GetProperty("diretoria").GetBoolean());
        var linha = painel.GetProperty("solicitacoes").EnumerateArray().Single(s => s.GetProperty("id").GetInt64() == id);
        Assert.Equal(5, linha.GetProperty("idCategoria").GetInt64());
        Assert.Contains(painel.GetProperty("filiais").EnumerateArray(), f => f.GetProperty("orcamentoMensal").GetDecimal() > 0);
        Assert.Equal(8, painel.GetProperty("categorias").GetArrayLength());

        Assert.Equal(HttpStatusCode.Forbidden, (await ana.GetAsync("/painel")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsJsonAsync("/solicitacoes", new
        {
            titulo = "Categoria errada", idDepartamento = 6, idFilial = 1, centroCusto = "LOG-001", prioridade = "NORMAL",
            dataNecessidade = DateTime.Today.AddDays(5),
            itens = new object[] { new { descricao = "Item", quantidade = 1, unidade = "UN", idCategoria = 0 } }
        })).StatusCode);
    }
}
