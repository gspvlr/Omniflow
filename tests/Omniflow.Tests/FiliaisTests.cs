using System.Net;
using System.Net.Http.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class FiliaisTests(ApiFixture api)
{
    private const string CnpjDaMatriz = "11.222.333/0001-81";

    private static object Dados(string cnpj, string? nome = null, string? razaoSocial = "Omniflow Equipamentos Ltda", string? emailNf = "nf.filial@omniflow.local") => new
    {
        nome = nome ?? $"Filial {GeradorDocumentos.Sufixo()}",
        razaoSocial,
        cnpj,
        emailNf,
        endereco = "Rua XV de Novembro, 50 - Curitiba/PR"
    };

    private static object ComEndereco(string cnpj, string uf = "pr", string cep = "83322-000", string logradouro = "Rua  Iguaçu", string bairro = "Weissópolis") => new
    {
        nome = $"Filial Pinhais {GeradorDocumentos.Sufixo()}",
        razaoSocial = "Omniflow Equipamentos Ltda",
        cnpj,
        emailNf = (string?)null,
        endereco = "Texto antigo que o endereço em partes substitui",
        inscricaoEstadual = "isento",
        telefone = "(41) 3030-4000",
        cep,
        logradouro,
        numero = "1200",
        complemento = " ",
        bairro,
        cidade = "Pinhais",
        uf,
        instrucoesEntrega = "  Doca 3, das 8h às 16h.  "
    };

    private static async Task<long> CriarAsync(HttpClient admin, string? cnpj = null)
    {
        var resposta = await admin.PostAsJsonAsync("/filiais", Dados(cnpj ?? GeradorDocumentos.NovoCnpj()));
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    private static async Task<bool> NoCadastroDeUsuariosAsync(HttpClient admin, long id) =>
        (await (await admin.GetAsync("/usuarios/apoio")).JsonAsync()).GetProperty("filiais")
            .EnumerateArray().Any(f => f.GetProperty("id").GetInt64() == id);

    [Fact]
    public async Task So_quem_tem_o_modulo_de_filiais_acessa_o_cadastro()
    {
        var ana = await api.ClienteAsync("ana");
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.GetAsync("/filiais")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.GetAsync("/filiais/1")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.PostAsJsonAsync("/filiais", Dados(GeradorDocumentos.NovoCnpj()))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.PutAsJsonAsync("/filiais/1/situacao", new { ativo = false })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await (await api.ClienteAsync("admin")).GetAsync("/filiais")).StatusCode);
    }

    [Fact]
    public async Task Cria_com_cnpj_mascarado_grava_so_os_digitos_e_edita()
    {
        var admin = await api.ClienteAsync("admin");
        var cnpj = GeradorDocumentos.NovoCnpj();
        var id = await CriarAsync(admin, GeradorDocumentos.ComMascaraCnpj(cnpj));

        var criada = await (await admin.GetAsync($"/filiais/{id}")).JsonAsync();
        Assert.Equal(cnpj, criada.GetProperty("cnpj").GetString());
        Assert.Equal("Omniflow Equipamentos Ltda", criada.GetProperty("razaoSocial").GetString());
        Assert.Equal("nf.filial@omniflow.local", criada.GetProperty("emailNf").GetString());
        Assert.True(criada.GetProperty("ativo").GetBoolean());

        var novoNome = $"Filial Joinville {GeradorDocumentos.Sufixo()}";
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/filiais/{id}", Dados(cnpj, novoNome, emailNf: null))).StatusCode);
        var editada = await (await admin.GetAsync($"/filiais/{id}")).JsonAsync();
        Assert.Equal(novoNome, editada.GetProperty("nome").GetString());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, editada.GetProperty("emailNf").ValueKind);
        Assert.Contains((await (await admin.GetAsync("/filiais")).JsonAsync()).EnumerateArray(), f => f.GetProperty("id").GetInt64() == id);

        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/filiais/999999999")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/filiais/999999999", Dados(GeradorDocumentos.NovoCnpj()))).StatusCode);
    }

    [Fact]
    public async Task Cnpj_precisa_ser_valido_e_unico()
    {
        var admin = await api.ClienteAsync("admin");

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/filiais", Dados("11222333000182"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/filiais", Dados("123"))).StatusCode);

        var duplicado = await admin.PostAsJsonAsync("/filiais", Dados(CnpjDaMatriz));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, duplicado.StatusCode);
        Assert.Contains("CNPJ", (await duplicado.JsonAsync()).GetProperty("detail").GetString());

        var cnpjA = GeradorDocumentos.NovoCnpj();
        await CriarAsync(admin, cnpjA);
        var b = await CriarAsync(admin);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PutAsJsonAsync($"/filiais/{b}", Dados(GeradorDocumentos.ComMascaraCnpj(cnpjA)))).StatusCode);
    }

    [Fact]
    public async Task Campos_obrigatorios_e_email_valido()
    {
        var admin = await api.ClienteAsync("admin");

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/filiais", Dados(GeradorDocumentos.NovoCnpj(), nome: "  "))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/filiais", Dados(GeradorDocumentos.NovoCnpj(), razaoSocial: ""))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/filiais", Dados(GeradorDocumentos.NovoCnpj(), emailNf: "nao-e-email"))).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/filiais", Dados(GeradorDocumentos.NovoCnpj(), emailNf: null))).StatusCode);
    }

    [Fact]
    public async Task Endereco_em_partes_monta_o_endereco_usado_na_ordem_de_compra()
    {
        var admin = await api.ClienteAsync("admin");
        var cnpj = GeradorDocumentos.NovoCnpj();
        var resposta = await admin.PostAsJsonAsync("/filiais", ComEndereco(cnpj));
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var id = (await resposta.JsonAsync()).GetProperty("id").GetInt64();

        var filial = await (await admin.GetAsync($"/filiais/{id}")).JsonAsync();
        Assert.Equal("Rua Iguaçu, 1200 - Weissópolis - Pinhais/PR - CEP 83322-000", filial.GetProperty("endereco").GetString());
        Assert.Equal("83322000", filial.GetProperty("cep").GetString());
        Assert.Equal("PR", filial.GetProperty("uf").GetString());
        Assert.Equal("ISENTO", filial.GetProperty("inscricaoEstadual").GetString());
        Assert.Equal("4130304000", filial.GetProperty("telefone").GetString());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, filial.GetProperty("complemento").ValueKind);
        Assert.Equal("Doca 3, das 8h às 16h.", filial.GetProperty("instrucoesEntrega").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/filiais/{id}", Dados(cnpj))).StatusCode);
        var semPartes = await (await admin.GetAsync($"/filiais/{id}")).JsonAsync();
        Assert.Equal("Rua XV de Novembro, 50 - Curitiba/PR", semPartes.GetProperty("endereco").GetString());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, semPartes.GetProperty("logradouro").ValueKind);

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/filiais/{id}", ComEndereco(cnpj, uf: "XX"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/filiais/{id}", ComEndereco(cnpj, cep: "8332-000"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/filiais/{id}",
            ComEndereco(cnpj, logradouro: new string('a', 150), bairro: new string('b', 80)))).StatusCode);
    }

    [Fact]
    public async Task Inativa_sai_do_cadastro_de_usuarios_e_volta_ao_reativar()
    {
        var admin = await api.ClienteAsync("admin");
        var id = await CriarAsync(admin);
        Assert.True(await NoCadastroDeUsuariosAsync(admin, id));

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/filiais/{id}/situacao", new { ativo = false })).StatusCode);
        Assert.False(await NoCadastroDeUsuariosAsync(admin, id));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PutAsJsonAsync($"/filiais/{id}/situacao", new { ativo = false })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/filiais/{id}/situacao", new { ativo = true })).StatusCode);
        Assert.True(await NoCadastroDeUsuariosAsync(admin, id));
    }

    [Fact]
    public async Task Cada_alteracao_fica_registrada_no_log()
    {
        var admin = await api.ClienteAsync("admin");
        var cnpj = GeradorDocumentos.NovoCnpj();
        var id = await CriarAsync(admin, cnpj);
        await admin.PutAsJsonAsync($"/filiais/{id}", Dados(cnpj));
        await admin.PutAsJsonAsync($"/filiais/{id}/situacao", new { ativo = false });

        var acoes = await api.SqlAsync<string>(
            "SELECT string_agg(acao, ',' ORDER BY id) FROM ger_log WHERE entidade = 'FILIAL' AND id_registro = @id", new { id });
        Assert.Equal("CRIACAO,ALTERACAO,INATIVACAO", acoes);
    }
}
