using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class FornecedoresTests(ApiFixture api)
{
    public static object Dados(string documento, string sufixo, string? razaoSocial = null, string? email = "vendas@fornecedor.local", string? telefone = "(41) 3333-4444") => new
    {
        razaoSocial = razaoSocial ?? $"Fornecedor {sufixo} Comércio Ltda",
        nomeFantasia = $"Fantasia {sufixo}",
        documento,
        email,
        telefone,
        contato = "Marcos"
    };

    private static object Completo(string documento, string sufixo, string uf = "pr", string cep = "80010-010", int prazoEntregaDias = 7) => new
    {
        razaoSocial = $"Fornecedor {sufixo} Comércio Ltda",
        nomeFantasia = (string?)null,
        documento,
        email = (string?)null,
        telefone = (string?)null,
        contato = (string?)null,
        inscricaoEstadual = "90.123.456-78",
        cep,
        logradouro = "Rua Marechal Deodoro",
        numero = "630",
        complemento = "Conjunto 1204",
        bairro = "Centro",
        cidade = "Curitiba",
        uf,
        categoria = "Informática",
        condicaoPagamento = "30/60 dias",
        prazoEntregaDias,
        observacoes = "  Instalação inclusa.\nGarantia de 12 meses.  "
    };

    public static async Task<long> CriarAsync(HttpClient admin, string sufixo, string? documento = null)
    {
        var resposta = await admin.PostAsJsonAsync("/fornecedores", Dados(documento ?? GeradorDocumentos.NovoCnpj(), sufixo));
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    private static async Task<bool> NaBuscaDeCotacaoAsync(HttpClient cliente, string busca, long id) =>
        (await (await cliente.GetAsync($"/geral/fornecedores?busca={busca}")).JsonAsync())
            .EnumerateArray().Any(f => f.GetProperty("id").GetInt64() == id);

    private static object Proposta(JsonElement solicitacao, long idFornecedor)
    {
        var itens = solicitacao.GetProperty("itens");
        return new
        {
            idFornecedor,
            condicaoPagamento = "30 dias",
            formaPagamento = "Boleto",
            prazoEntregaDias = 7,
            validade = DateTime.Today.AddDays(10),
            valorFrete = 0,
            valorDesconto = 0,
            itens = new object[]
            {
                new { idSolicitacaoItem = itens[0].GetProperty("id").GetInt64(), disponivel = true, quantidade = 3, valorUnitario = 3000, valorDesconto = 0 },
                new { idSolicitacaoItem = itens[1].GetProperty("id").GetInt64(), disponivel = true, quantidade = 3, valorUnitario = 80, valorDesconto = 0 }
            }
        };
    }

    [Fact]
    public async Task So_quem_tem_o_modulo_de_fornecedores_acessa_o_cadastro()
    {
        var sufixo = GeradorDocumentos.Sufixo();
        foreach (var login in new[] { "ana", "bruno" })
        {
            var cliente = await api.ClienteAsync(login);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.GetAsync("/fornecedores")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.GetAsync("/fornecedores/1")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.PostAsJsonAsync("/fornecedores", Dados(GeradorDocumentos.NovoCnpj(), sufixo))).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.PutAsJsonAsync("/fornecedores/1/situacao", new { ativo = false })).StatusCode);
        }
        Assert.Equal(HttpStatusCode.OK, (await (await api.ClienteAsync("admin")).GetAsync("/fornecedores")).StatusCode);
    }

    [Fact]
    public async Task Aceita_cnpj_ou_cpf_e_grava_documento_e_telefone_so_com_digitos()
    {
        var admin = await api.ClienteAsync("admin");
        var cnpj = GeradorDocumentos.NovoCnpj();
        var sufixo = GeradorDocumentos.Sufixo();
        var id = await CriarAsync(admin, sufixo, GeradorDocumentos.ComMascaraCnpj(cnpj));

        var criado = await (await admin.GetAsync($"/fornecedores/{id}")).JsonAsync();
        Assert.Equal(cnpj, criado.GetProperty("documento").GetString());
        Assert.Equal("4133334444", criado.GetProperty("telefone").GetString());
        Assert.Equal($"Fantasia {sufixo}", criado.GetProperty("nomeFantasia").GetString());
        Assert.Equal("Marcos", criado.GetProperty("contato").GetString());
        Assert.True(criado.GetProperty("ativo").GetBoolean());

        var cpf = GeradorDocumentos.NovoCpf();
        var pessoaFisica = await CriarAsync(admin, GeradorDocumentos.Sufixo(), GeradorDocumentos.ComMascaraCpf(cpf));
        Assert.Equal(cpf, (await (await admin.GetAsync($"/fornecedores/{pessoaFisica}")).JsonAsync()).GetProperty("documento").GetString());

        var razao = $"Razão Editada {sufixo} Ltda";
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/fornecedores/{id}", Dados(cnpj, sufixo, razao, email: null, telefone: null))).StatusCode);
        var editado = await (await admin.GetAsync($"/fornecedores/{id}")).JsonAsync();
        Assert.Equal(razao, editado.GetProperty("razaoSocial").GetString());
        Assert.Equal(JsonValueKind.Null, editado.GetProperty("email").ValueKind);
        Assert.Equal(JsonValueKind.Null, editado.GetProperty("telefone").ValueKind);
        Assert.Contains((await (await admin.GetAsync("/fornecedores")).JsonAsync()).EnumerateArray(), f => f.GetProperty("id").GetInt64() == id);

        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/fornecedores/999999999")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/fornecedores/999999999", Dados(GeradorDocumentos.NovoCnpj(), sufixo))).StatusCode);
    }

    [Fact]
    public async Task Guarda_endereco_categoria_condicao_prazo_e_observacoes()
    {
        var admin = await api.ClienteAsync("admin");
        var sufixo = GeradorDocumentos.Sufixo();
        var cnpj = GeradorDocumentos.NovoCnpj();
        var resposta = await admin.PostAsJsonAsync("/fornecedores", Completo(cnpj, sufixo));
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var id = (await resposta.JsonAsync()).GetProperty("id").GetInt64();

        var fornecedor = await (await admin.GetAsync($"/fornecedores/{id}")).JsonAsync();
        Assert.Equal("90.123.456-78", fornecedor.GetProperty("inscricaoEstadual").GetString());
        Assert.Equal("80010010", fornecedor.GetProperty("cep").GetString());
        Assert.Equal("Rua Marechal Deodoro", fornecedor.GetProperty("logradouro").GetString());
        Assert.Equal("630", fornecedor.GetProperty("numero").GetString());
        Assert.Equal("Conjunto 1204", fornecedor.GetProperty("complemento").GetString());
        Assert.Equal("Centro", fornecedor.GetProperty("bairro").GetString());
        Assert.Equal("Curitiba", fornecedor.GetProperty("cidade").GetString());
        Assert.Equal("PR", fornecedor.GetProperty("uf").GetString());
        Assert.Equal("Informática", fornecedor.GetProperty("categoria").GetString());
        Assert.Equal("30/60 dias", fornecedor.GetProperty("condicaoPagamento").GetString());
        Assert.Equal(7, fornecedor.GetProperty("prazoEntregaDias").GetInt32());
        Assert.Equal("Instalação inclusa.\nGarantia de 12 meses.", fornecedor.GetProperty("observacoes").GetString());

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/fornecedores/{id}", Completo(cnpj, sufixo, prazoEntregaDias: 366))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/fornecedores/{id}", Completo(cnpj, sufixo, uf: "XX"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/fornecedores/{id}", Completo(cnpj, sufixo, cep: "123"))).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/fornecedores/{id}", Completo(cnpj, sufixo, prazoEntregaDias: 0))).StatusCode);
        Assert.Equal(0, (await (await admin.GetAsync($"/fornecedores/{id}")).JsonAsync()).GetProperty("prazoEntregaDias").GetInt32());
    }

    [Fact]
    public async Task Documento_precisa_ser_valido_e_unico()
    {
        var admin = await api.ClienteAsync("admin");
        var sufixo = GeradorDocumentos.Sufixo();

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/fornecedores", Dados("22333444000110", sufixo))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/fornecedores", Dados("52998224724", sufixo))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/fornecedores", Dados("", sufixo))).StatusCode);

        var cnpj = GeradorDocumentos.NovoCnpj();
        await CriarAsync(admin, sufixo, cnpj);
        var duplicado = await admin.PostAsJsonAsync("/fornecedores", Dados(GeradorDocumentos.ComMascaraCnpj(cnpj), GeradorDocumentos.Sufixo()));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, duplicado.StatusCode);
        Assert.Contains("já existe", (await duplicado.JsonAsync()).GetProperty("detail").GetString(), StringComparison.OrdinalIgnoreCase);

        var outro = await CriarAsync(admin, GeradorDocumentos.Sufixo());
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PutAsJsonAsync($"/fornecedores/{outro}", Dados(cnpj, sufixo))).StatusCode);
    }

    [Fact]
    public async Task Campos_obrigatorios_email_e_telefone_validos()
    {
        var admin = await api.ClienteAsync("admin");
        var sufixo = GeradorDocumentos.Sufixo();

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/fornecedores", Dados(GeradorDocumentos.NovoCnpj(), sufixo, razaoSocial: " "))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/fornecedores", Dados(GeradorDocumentos.NovoCnpj(), sufixo, email: "nao-e-email"))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/fornecedores", Dados(GeradorDocumentos.NovoCnpj(), sufixo, telefone: "3333-444"))).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await admin.PostAsJsonAsync("/fornecedores", Dados(GeradorDocumentos.NovoCnpj(), sufixo, email: null, telefone: null))).StatusCode);
    }

    [Fact]
    public async Task Busca_de_cotacao_por_nome_traz_so_quem_combina()
    {
        var bruno = await api.ClienteAsync("bruno");
        var achados = (await (await bruno.GetAsync("/geral/fornecedores?busca=gama")).JsonAsync()).EnumerateArray()
            .Select(f => f.GetProperty("nome").GetString()).ToList();

        Assert.Contains("Gama Suprimentos", achados);
        Assert.DoesNotContain("Alfa Tech", achados);
        Assert.True(await NaBuscaDeCotacaoAsync(bruno, "22.333.444", 1));
    }

    [Fact]
    public async Task Inativo_sai_da_busca_de_cotacao_e_volta_ao_reativar()
    {
        var admin = await api.ClienteAsync("admin");
        var bruno = await api.ClienteAsync("bruno");
        var sufixo = GeradorDocumentos.Sufixo();
        var id = await CriarAsync(admin, sufixo);
        Assert.True(await NaBuscaDeCotacaoAsync(bruno, sufixo, id));

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/fornecedores/{id}/situacao", new { ativo = false })).StatusCode);
        Assert.False(await NaBuscaDeCotacaoAsync(bruno, sufixo, id));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PutAsJsonAsync($"/fornecedores/{id}/situacao", new { ativo = false })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/fornecedores/{id}/situacao", new { ativo = true })).StatusCode);
        Assert.True(await NaBuscaDeCotacaoAsync(bruno, sufixo, id));
    }

    [Fact]
    public async Task Inativo_nao_entra_em_proposta_nova()
    {
        var admin = await api.ClienteAsync("admin");
        var id = await CriarAsync(admin, GeradorDocumentos.Sufixo());
        await admin.PutAsJsonAsync($"/fornecedores/{id}/situacao", new { ativo = false });

        var solicitacao = await Cenario.CriarEnviadaAsync(await api.ClienteAsync("ana"));
        var bruno = await api.ClienteAsync("bruno");
        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsync($"/solicitacoes/{solicitacao}/assumir", null)).StatusCode);
        var dados = await (await bruno.GetAsync($"/solicitacoes/{solicitacao}")).JsonAsync();

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await bruno.PostAsJsonAsync($"/solicitacoes/{solicitacao}/cotacoes", Proposta(dados, id))).StatusCode);
        await admin.PutAsJsonAsync($"/fornecedores/{id}/situacao", new { ativo = true });
        Assert.Equal(HttpStatusCode.Created, (await bruno.PostAsJsonAsync($"/solicitacoes/{solicitacao}/cotacoes", Proposta(dados, id))).StatusCode);
    }

    [Fact]
    public async Task Cada_alteracao_fica_registrada_no_log()
    {
        var admin = await api.ClienteAsync("admin");
        var sufixo = GeradorDocumentos.Sufixo();
        var cnpj = GeradorDocumentos.NovoCnpj();
        var id = await CriarAsync(admin, sufixo, cnpj);
        await admin.PutAsJsonAsync($"/fornecedores/{id}", Dados(cnpj, sufixo));
        await admin.PutAsJsonAsync($"/fornecedores/{id}/situacao", new { ativo = false });

        var acoes = await api.SqlAsync<string>(
            "SELECT string_agg(acao, ',' ORDER BY id) FROM ger_log WHERE entidade = 'FORNECEDOR' AND id_registro = @id", new { id });
        Assert.Equal("CRIACAO,ALTERACAO,INATIVACAO", acoes);
    }
}
