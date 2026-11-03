using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

public static class Cenario
{
    public static object Solicitacao(string titulo = "Notebooks para o time de TI", long idFilial = 1, long idDepartamento = 1) => new
    {
        titulo,
        justificativa = "Troca de equipamentos antigos",
        idDepartamento,
        idFilial,
        centroCusto = "TI-001",
        prioridade = "ALTA",
        dataNecessidade = DateTime.Today.AddDays(7),
        itens = new object[]
        {
            new { descricao = "Notebook i7 16GB", especificacao = "SSD 512GB", quantidade = 3, unidade = "un" },
            new { descricao = "Mouse sem fio", quantidade = 3, unidade = "UN" }
        }
    };

    public static async Task<long> CriarSolicitacaoAsync(HttpClient cliente, object? dados = null)
    {
        var resposta = await cliente.PostAsJsonAsync("/solicitacoes", dados ?? Solicitacao());
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetInt64();
    }

    public static async Task<long> CriarEnviadaAsync(HttpClient cliente, object? dados = null)
    {
        var id = await CriarSolicitacaoAsync(cliente, dados);
        Assert.Equal(HttpStatusCode.NoContent, (await cliente.PostAsync($"/solicitacoes/{id}/enviar", null)).StatusCode);
        return id;
    }

    public static async Task<JsonElement> JsonAsync(this HttpResponseMessage resposta) =>
        await resposta.Content.ReadFromJsonAsync<JsonElement>();
}
