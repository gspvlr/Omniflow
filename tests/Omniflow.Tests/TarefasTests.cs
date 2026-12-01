using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class TarefasTests(ApiFixture api)
{
    private static object Dados(string titulo, long? idResponsavel = null, long? idSolicitacao = null, string tipo = "ligar") => new
    {
        titulo,
        descricao = "Confirmar o prazo",
        tipo,
        prazo = DateTime.Today.AddDays(1).AddHours(9),
        idResponsavel,
        idSolicitacao
    };

    private static async Task<long> CriarAsync(HttpClient cliente, object dados)
    {
        var resposta = await cliente.PostAsJsonAsync("/tarefas", dados);
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    private static async Task<JsonElement?> AcharAsync(HttpClient cliente, long id, bool equipe = false)
    {
        var lista = await (await cliente.GetAsync($"/tarefas?equipe={equipe}")).JsonAsync();
        return lista.EnumerateArray().Where(t => t.GetProperty("id").GetInt64() == id).Cast<JsonElement?>().FirstOrDefault();
    }

    [Fact]
    public async Task Ciclo_da_tarefa_criar_concluir_reabrir_editar_e_excluir()
    {
        var bruno = await api.ClienteAsync("bruno");
        var id = await CriarAsync(bruno, Dados("  Ligar   para o fornecedor "));

        var tarefa = (await AcharAsync(bruno, id))!.Value;
        Assert.Equal("Ligar para o fornecedor", tarefa.GetProperty("titulo").GetString());
        Assert.Equal("Bruno Lima", tarefa.GetProperty("responsavel").GetString());
        Assert.Equal(JsonValueKind.Null, tarefa.GetProperty("concluidaEm").ValueKind);

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PutAsJsonAsync($"/tarefas/{id}/concluida", new { concluida = true })).StatusCode);
        Assert.NotEqual(JsonValueKind.Null, (await AcharAsync(bruno, id))!.Value.GetProperty("concluidaEm").ValueKind);
        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PutAsJsonAsync($"/tarefas/{id}/concluida", new { concluida = false })).StatusCode);
        Assert.Equal(JsonValueKind.Null, (await AcharAsync(bruno, id))!.Value.GetProperty("concluidaEm").ValueKind);

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PutAsJsonAsync($"/tarefas/{id}", Dados("Cobrar a entrega", tipo: "cobrar"))).StatusCode);
        Assert.Equal("cobrar", (await AcharAsync(bruno, id))!.Value.GetProperty("tipo").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await bruno.DeleteAsync($"/tarefas/{id}")).StatusCode);
        Assert.Null(await AcharAsync(bruno, id));
    }

    [Fact]
    public async Task Gestor_passa_tarefa_para_a_equipe_e_quem_esta_fora_nao_ve()
    {
        var diego = await api.ClienteAsync("diego");
        var bruno = await api.ClienteAsync("bruno");
        var ana = await api.ClienteAsync("ana");

        var equipe = (await (await diego.GetAsync("/tarefas/equipe")).JsonAsync()).EnumerateArray().Select(p => p.GetProperty("id").GetInt64()).ToList();
        Assert.Contains(3, equipe);
        Assert.Contains(2, equipe);

        var id = await CriarAsync(diego, Dados("Revisar cotação", idResponsavel: 3));
        Assert.NotNull(await AcharAsync(bruno, id));
        Assert.Null(await AcharAsync(diego, id));
        Assert.NotNull(await AcharAsync(diego, id, equipe: true));

        Assert.Equal(HttpStatusCode.NotFound, (await ana.PutAsJsonAsync($"/tarefas/{id}/concluida", new { concluida = true })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await ana.DeleteAsync($"/tarefas/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await bruno.PostAsJsonAsync("/tarefas", Dados("Para o chefe", idResponsavel: 5))).StatusCode);
    }

    [Fact]
    public async Task Valida_dados_e_solicitacao_que_a_pessoa_nao_ve()
    {
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");

        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsJsonAsync("/tarefas", Dados(" "))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ana.PostAsJsonAsync("/tarefas", Dados("Algo", tipo: "festa"))).StatusCode);

        var idDaCarla = await Cenario.CriarEnviadaAsync(await api.ClienteAsync("carla"));
        Assert.Equal(HttpStatusCode.NotFound, (await ana.PostAsJsonAsync("/tarefas", Dados("Ver a SC", idSolicitacao: idDaCarla))).StatusCode);

        var id = await CriarAsync(bruno, Dados("Cotar a SC", idSolicitacao: idDaCarla));
        var tarefa = (await AcharAsync(bruno, id))!.Value;
        Assert.Equal(idDaCarla, tarefa.GetProperty("idSolicitacao").GetInt64());
        Assert.True(tarefa.GetProperty("numeroSolicitacao").GetInt64() > 0);
    }
}
