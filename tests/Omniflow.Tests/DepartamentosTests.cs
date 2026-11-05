using System.Net;
using System.Net.Http.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class DepartamentosTests(ApiFixture api)
{
    private static string NomeUnico(string prefixo = "Departamento") => $"{prefixo} {GeradorDocumentos.Sufixo()}";

    public static async Task<long> CriarAsync(HttpClient admin, string? nome = null)
    {
        var resposta = await admin.PostAsJsonAsync("/departamentos", new { nome = nome ?? NomeUnico() });
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    private static async Task<bool> NasOpcoesDoFluxoAsync(HttpClient cliente, long id) =>
        (await (await cliente.GetAsync("/geral/departamentos")).JsonAsync())
            .EnumerateArray().Any(d => d.GetProperty("id").GetInt64() == id);

    [Fact]
    public async Task So_quem_tem_o_modulo_de_departamentos_acessa_o_cadastro()
    {
        var ana = await api.ClienteAsync("ana");
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.GetAsync("/departamentos")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.GetAsync("/departamentos/1")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.PostAsJsonAsync("/departamentos", new { nome = NomeUnico() })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.PutAsJsonAsync("/departamentos/1", new { nome = NomeUnico() })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.PutAsJsonAsync("/departamentos/1/situacao", new { ativo = false })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await (await api.ClienteAsync("admin")).GetAsync("/departamentos")).StatusCode);
    }

    [Fact]
    public async Task Cria_edita_e_consulta_com_nome_sem_espacos_sobrando()
    {
        var admin = await api.ClienteAsync("admin");
        var nome = NomeUnico();
        var id = await CriarAsync(admin, $"  {nome.Replace(" ", "   ")}  ");

        var criado = await (await admin.GetAsync($"/departamentos/{id}")).JsonAsync();
        Assert.Equal(nome, criado.GetProperty("nome").GetString());
        Assert.True(criado.GetProperty("ativo").GetBoolean());

        var novoNome = NomeUnico("Compras");
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/departamentos/{id}", new { nome = novoNome })).StatusCode);
        Assert.Contains((await (await admin.GetAsync("/departamentos")).JsonAsync()).EnumerateArray(),
            d => d.GetProperty("id").GetInt64() == id && d.GetProperty("nome").GetString() == novoNome);

        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/departamentos/999999999")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/departamentos/999999999", new { nome = NomeUnico() })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/departamentos/999999999/situacao", new { ativo = false })).StatusCode);
    }

    [Fact]
    public async Task Nome_e_obrigatorio_e_unico_sem_diferenciar_maiusculas()
    {
        var admin = await api.ClienteAsync("admin");
        var nome = NomeUnico();
        var id = await CriarAsync(admin, nome);

        var vazio = await admin.PostAsJsonAsync("/departamentos", new { nome = "   " });
        Assert.Equal(HttpStatusCode.BadRequest, vazio.StatusCode);
        Assert.True((await vazio.JsonAsync()).TryGetProperty("erros", out _));
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/departamentos", new { nome = new string('x', 101) })).StatusCode);

        var duplicado = await admin.PostAsJsonAsync("/departamentos", new { nome = nome.ToUpperInvariant() });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, duplicado.StatusCode);
        Assert.Contains("já existe", (await duplicado.JsonAsync()).GetProperty("detail").GetString(), StringComparison.OrdinalIgnoreCase);

        var outro = await CriarAsync(admin);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PutAsJsonAsync($"/departamentos/{outro}", new { nome })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/departamentos/{id}", new { nome = nome.ToLowerInvariant() })).StatusCode);
    }

    [Fact]
    public async Task Inativo_sai_das_opcoes_do_fluxo_e_volta_ao_reativar()
    {
        var admin = await api.ClienteAsync("admin");
        var id = await CriarAsync(admin);
        Assert.True(await NasOpcoesDoFluxoAsync(admin, id));

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/departamentos/{id}/situacao", new { ativo = false })).StatusCode);
        Assert.False(await NasOpcoesDoFluxoAsync(admin, id));
        Assert.False((await (await admin.GetAsync($"/departamentos/{id}")).JsonAsync()).GetProperty("ativo").GetBoolean());
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PutAsJsonAsync($"/departamentos/{id}/situacao", new { ativo = false })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/departamentos/{id}/situacao", new { ativo = true })).StatusCode);
        Assert.True(await NasOpcoesDoFluxoAsync(admin, id));
    }

    [Fact]
    public async Task Cada_alteracao_fica_registrada_no_log()
    {
        var admin = await api.ClienteAsync("admin");
        var id = await CriarAsync(admin);
        await admin.PutAsJsonAsync($"/departamentos/{id}", new { nome = NomeUnico() });
        await admin.PutAsJsonAsync($"/departamentos/{id}/situacao", new { ativo = false });
        await admin.PutAsJsonAsync($"/departamentos/{id}/situacao", new { ativo = true });

        var acoes = await api.SqlAsync<string>(
            "SELECT string_agg(acao, ',' ORDER BY id) FROM ger_log WHERE entidade = 'DEPARTAMENTO' AND id_registro = @id", new { id });
        Assert.Equal("CRIACAO,ALTERACAO,INATIVACAO,ATIVACAO", acoes);
    }
}
