using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class AlcadasTests(ApiFixture api)
{
    private const long Carla = 4;
    private const long Matriz = 1;

    private static Task<HttpResponseMessage> PostarAsync(HttpClient admin, long idUsuario, long idDepartamento, long idFilial, decimal valor) =>
        admin.PostAsJsonAsync("/alcadas", new { idUsuario, idDepartamento, idFilial, valor });

    private static async Task<long> CriarAsync(HttpClient admin, long idUsuario, long idDepartamento, long idFilial, decimal valor)
    {
        var resposta = await PostarAsync(admin, idUsuario, idDepartamento, idFilial, valor);
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    public static async Task<long> NovoUsuarioAsync(HttpClient admin, long idDepartamento = 3)
    {
        var sufixo = GeradorDocumentos.Sufixo();
        var resposta = await admin.PostAsJsonAsync("/usuarios", new
        {
            nome = "Otávio Alçada Teste",
            cpf = GeradorDocumentos.NovoCpf(),
            email = $"otavio.{sufixo}@omniflow.local",
            login = $"otavio.{sufixo}",
            idDepartamento,
            idFilial = Matriz,
            eGestor = false,
            permissoes = new[] { new { idFilial = Matriz, idModulo = 3 } }
        });
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return (await resposta.JsonAsync()).GetProperty("id").GetInt64();
    }

    private static Task<HttpResponseMessage> LoteAsync(HttpClient cliente, long[] departamentos, long[] filiais, decimal valor,
        bool substituir = false, bool ativo = true, long idUsuario = Carla) =>
        cliente.PostAsJsonAsync("/alcadas/lote", new { idUsuario, departamentos, filiais, valor, ativo, substituir });

    private static async Task<(int Criadas, int Atualizadas, int Mantidas)> ResultadoAsync(Task<HttpResponseMessage> envio)
    {
        var resposta = await envio;
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var corpo = await resposta.JsonAsync();
        return (corpo.GetProperty("criadas").GetInt32(), corpo.GetProperty("atualizadas").GetInt32(), corpo.GetProperty("mantidas").GetInt32());
    }

    private Task<long> ContarDaCarlaAsync(long[] departamentos, decimal valor, bool ativas) =>
        api.SqlAsync<long>("""
            SELECT count(*) FROM cmp_alcada
             WHERE id_usuario = @Carla AND id_departamento = ANY(@departamentos) AND valor_alcada = @valor AND ativo = @ativas
            """, new { Carla, departamentos, valor, ativas });

    private static async Task<List<long>> ElegiveisAsync(HttpClient solicitante, long idSolicitacao, long idCotacao) =>
        (await (await solicitante.GetAsync($"/solicitacoes/{idSolicitacao}/aprovadores-elegiveis?idCotacao={idCotacao}")).JsonAsync())
            .EnumerateArray().Select(a => a.GetProperty("idUsuario").GetInt64()).ToList();

    private static object Proposta(JsonElement itens, long idFornecedor) => new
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
            new { idSolicitacaoItem = itens[0].GetProperty("id").GetInt64(), disponivel = true, quantidade = 3, valorUnitario = 3000, valorDesconto = 500 },
            new { idSolicitacaoItem = itens[1].GetProperty("id").GetInt64(), disponivel = true, quantidade = 3, valorUnitario = 80, valorDesconto = 0 }
        }
    };

    [Fact]
    public async Task So_quem_tem_o_modulo_de_alcadas_acessa_o_cadastro()
    {
        foreach (var login in new[] { "ana", "carla" })
        {
            var cliente = await api.ClienteAsync(login);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.GetAsync("/alcadas")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.GetAsync("/alcadas/apoio")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.GetAsync("/alcadas/1")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await PostarAsync(cliente, Carla, 1, Matriz, 1000)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.PutAsJsonAsync("/alcadas/1", new { valor = 1 })).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await cliente.PutAsJsonAsync("/alcadas/1/situacao", new { ativo = false })).StatusCode);
        }
        Assert.Equal(HttpStatusCode.OK, (await (await api.ClienteAsync("admin")).GetAsync("/alcadas")).StatusCode);
    }

    [Fact]
    public async Task Ninguem_mexe_na_propria_alcada_nem_em_filial_que_nao_administra()
    {
        var admin = await api.ClienteAsync("admin");
        var departamento = await DepartamentosTests.CriarAsync(admin);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await PostarAsync(admin, 1, departamento, Matriz, 1000)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await LoteAsync(admin, [departamento], [Matriz], 1000, idUsuario: 1)).StatusCode);

        var sufixo = GeradorDocumentos.Sufixo();
        var criado = await admin.PostAsJsonAsync("/usuarios", new
        {
            nome = "Gil Alçadas Matriz",
            cpf = GeradorDocumentos.NovoCpf(),
            email = $"gil.{sufixo}@omniflow.local",
            login = $"gil.{sufixo}",
            idDepartamento = 3,
            idFilial = Matriz,
            eGestor = false,
            permissoes = new[] { new { idFilial = Matriz, idModulo = 14 } }
        });
        Assert.Equal(HttpStatusCode.Created, criado.StatusCode);
        await api.SqlAsync<int>("UPDATE ger_usuario SET senha_hash = (SELECT senha_hash FROM ger_usuario WHERE id = 1) WHERE login = @login",
            new { login = $"gil.{sufixo}" });
        var gil = await api.ClienteAsync($"gil.{sufixo}");

        var daFilial = await CriarAsync(admin, Carla, departamento, 2, 1000);
        Assert.Equal(HttpStatusCode.Forbidden, (await gil.GetAsync($"/alcadas/{daFilial}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await PostarAsync(gil, Carla, departamento, 2, 5000)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await LoteAsync(gil, [departamento], [Matriz, 2], 5000)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await gil.PutAsJsonAsync($"/alcadas/{daFilial}", new { valor = 5000 })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await gil.PutAsJsonAsync($"/alcadas/{daFilial}/situacao", new { ativo = false })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await gil.DeleteAsync($"/alcadas/{daFilial}")).StatusCode);
        var daMatriz = await CriarAsync(gil, Carla, departamento, Matriz, 5000);

        var visiveis = (await (await gil.GetAsync("/alcadas")).JsonAsync()).EnumerateArray().Select(a => a.GetProperty("id").GetInt64()).ToList();
        Assert.Contains(daMatriz, visiveis);
        Assert.DoesNotContain(daFilial, visiveis);

        var apoio = await (await gil.GetAsync("/alcadas/apoio")).JsonAsync();
        var filiaisApoio = apoio.GetProperty("filiais").EnumerateArray().Select(f => f.GetProperty("id").GetInt64()).ToList();
        Assert.Equal([Matriz], filiaisApoio);
    }

    [Fact]
    public async Task Cria_consulta_com_nomes_e_edita_so_o_valor()
    {
        var admin = await api.ClienteAsync("admin");
        var nomeDepartamento = $"Alçadas {GeradorDocumentos.Sufixo()}";
        var departamento = await DepartamentosTests.CriarAsync(admin, nomeDepartamento);
        var id = await CriarAsync(admin, Carla, departamento, Matriz, 2500.50m);

        var criada = await (await admin.GetAsync($"/alcadas/{id}")).JsonAsync();
        Assert.Equal(Carla, criada.GetProperty("idUsuario").GetInt64());
        Assert.Equal("Carla Souza", criada.GetProperty("usuario").GetString());
        Assert.Equal(nomeDepartamento, criada.GetProperty("departamento").GetString());
        Assert.Equal("Matriz Curitiba", criada.GetProperty("filial").GetString());
        Assert.Equal(2500.50m, criada.GetProperty("valor").GetDecimal());
        Assert.True(criada.GetProperty("ativo").GetBoolean());
        Assert.Equal(JsonValueKind.Null, criada.GetProperty("dataEdicao").ValueKind);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/alcadas/{id}", new { valor = 3000 })).StatusCode);
        var editada = await (await admin.GetAsync($"/alcadas/{id}")).JsonAsync();
        Assert.Equal(3000m, editada.GetProperty("valor").GetDecimal());
        Assert.NotEqual(JsonValueKind.Null, editada.GetProperty("dataEdicao").ValueKind);
        Assert.Equal(1L, await api.SqlAsync<long>("SELECT alterado_por FROM cmp_alcada WHERE id = @id", new { id }));

        Assert.Contains((await (await admin.GetAsync("/alcadas")).JsonAsync()).EnumerateArray(),
            a => a.GetProperty("id").GetInt64() == id && a.GetProperty("usuario").GetString() == "Carla Souza");

        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync("/alcadas/999999999")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/alcadas/999999999", new { valor = 10 })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync("/alcadas/999999999/situacao", new { ativo = false })).StatusCode);
    }

    [Fact]
    public async Task Exclui_a_alcada_e_libera_o_mesmo_escopo()
    {
        var admin = await api.ClienteAsync("admin");
        var usuario = await NovoUsuarioAsync(admin);
        var id = await CriarAsync(admin, usuario, 3, Matriz, 2000);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/alcadas/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.GetAsync($"/alcadas/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync($"/alcadas/{id}")).StatusCode);
        await CriarAsync(admin, usuario, 3, Matriz, 2500);

        var ana = await api.ClienteAsync("ana");
        Assert.Equal(HttpStatusCode.Forbidden, (await ana.DeleteAsync("/alcadas/1")).StatusCode);
    }

    [Fact]
    public async Task Valor_precisa_ser_positivo_e_caber_no_banco()
    {
        var admin = await api.ClienteAsync("admin");
        var departamento = await DepartamentosTests.CriarAsync(admin);

        Assert.Equal(HttpStatusCode.BadRequest, (await PostarAsync(admin, Carla, departamento, Matriz, 0)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await PostarAsync(admin, Carla, departamento, Matriz, -1)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await PostarAsync(admin, Carla, departamento, Matriz, 10_000_000_000_000m)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await PostarAsync(admin, Carla, departamento, Matriz, 10.001m)).StatusCode);

        var id = await CriarAsync(admin, Carla, departamento, Matriz, 9_999_999_999_999.99m);
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync($"/alcadas/{id}", new { valor = 0 })).StatusCode);
    }

    [Fact]
    public async Task E_unica_por_usuario_departamento_e_filial_mesmo_inativa()
    {
        var admin = await api.ClienteAsync("admin");
        var departamento = await DepartamentosTests.CriarAsync(admin);
        var id = await CriarAsync(admin, Carla, departamento, Matriz, 1000);

        var duplicada = await PostarAsync(admin, Carla, departamento, Matriz, 2000);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, duplicada.StatusCode);
        Assert.Contains("já existe", (await duplicada.JsonAsync()).GetProperty("detail").GetString(), StringComparison.OrdinalIgnoreCase);

        await admin.PutAsJsonAsync($"/alcadas/{id}/situacao", new { ativo = false });
        var inativa = await PostarAsync(admin, Carla, departamento, Matriz, 2000);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, inativa.StatusCode);
        Assert.Contains("reative", (await inativa.JsonAsync()).GetProperty("detail").GetString(), StringComparison.OrdinalIgnoreCase);

        Assert.Equal(HttpStatusCode.Created, (await PostarAsync(admin, Carla, departamento, 2, 1000)).StatusCode);
    }

    [Fact]
    public async Task Exige_usuario_departamento_e_filial_ativos_e_existentes()
    {
        var admin = await api.ClienteAsync("admin");
        var departamento = await DepartamentosTests.CriarAsync(admin);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await PostarAsync(admin, 999999999, departamento, Matriz, 1000)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await PostarAsync(admin, Carla, 999999999, Matriz, 1000)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await PostarAsync(admin, Carla, departamento, 999999999, 1000)).StatusCode);

        var inativo = await DepartamentosTests.CriarAsync(admin);
        await admin.PutAsJsonAsync($"/departamentos/{inativo}/situacao", new { ativo = false });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await PostarAsync(admin, Carla, inativo, Matriz, 1000)).StatusCode);

        var usuario = await NovoUsuarioAsync(admin);
        await admin.PutAsJsonAsync($"/usuarios/{usuario}/situacao", new { ativo = false });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await PostarAsync(admin, usuario, departamento, Matriz, 1000)).StatusCode);
        await admin.PutAsJsonAsync($"/usuarios/{usuario}/situacao", new { ativo = true });
        Assert.Equal(HttpStatusCode.Created, (await PostarAsync(admin, usuario, departamento, Matriz, 1000)).StatusCode);
    }

    [Fact]
    public async Task Apoio_lista_so_usuarios_departamentos_e_filiais_ativos()
    {
        var admin = await api.ClienteAsync("admin");
        var ativo = await DepartamentosTests.CriarAsync(admin);
        var inativo = await DepartamentosTests.CriarAsync(admin);
        await admin.PutAsJsonAsync($"/departamentos/{inativo}/situacao", new { ativo = false });

        var apoio = await (await admin.GetAsync("/alcadas/apoio")).JsonAsync();
        static List<long> Ids(JsonElement lista) => lista.EnumerateArray().Select(o => o.GetProperty("id").GetInt64()).ToList();

        Assert.Contains(Carla, Ids(apoio.GetProperty("usuarios")));
        Assert.Contains(Matriz, Ids(apoio.GetProperty("filiais")));
        Assert.Contains(ativo, Ids(apoio.GetProperty("departamentos")));
        Assert.DoesNotContain(inativo, Ids(apoio.GetProperty("departamentos")));
    }

    [Fact]
    public async Task Admin_cria_fornecedor_e_alcada_e_eles_aparecem_no_fluxo()
    {
        var admin = await api.ClienteAsync("admin");
        var ana = await api.ClienteAsync("ana");
        var bruno = await api.ClienteAsync("bruno");
        var carla = await api.ClienteAsync("carla");

        var departamento = await DepartamentosTests.CriarAsync(admin);
        var sufixo = GeradorDocumentos.Sufixo();
        var fornecedor = await FornecedoresTests.CriarAsync(admin, sufixo);
        var alcada = await CriarAsync(admin, Carla, departamento, Matriz, 50000);

        Assert.Contains((await (await bruno.GetAsync($"/geral/fornecedores?busca={sufixo}")).JsonAsync()).EnumerateArray(),
            f => f.GetProperty("id").GetInt64() == fornecedor);

        var solicitacao = await Cenario.CriarEnviadaAsync(ana, Cenario.Solicitacao(idDepartamento: departamento));
        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsync($"/solicitacoes/{solicitacao}/assumir", null)).StatusCode);
        var itens = (await (await bruno.GetAsync($"/solicitacoes/{solicitacao}")).JsonAsync()).GetProperty("itens");
        var proposta = await bruno.PostAsJsonAsync($"/solicitacoes/{solicitacao}/cotacoes", Proposta(itens, fornecedor));
        Assert.Equal(HttpStatusCode.Created, proposta.StatusCode);
        var cotacao = (await proposta.JsonAsync()).GetProperty("id").GetInt64();
        Assert.Equal(HttpStatusCode.NoContent, (await bruno.PostAsync($"/solicitacoes/{solicitacao}/enviar-propostas", null)).StatusCode);

        Assert.Equal([Carla], await ElegiveisAsync(ana, solicitacao, cotacao));

        await admin.PutAsJsonAsync($"/alcadas/{alcada}/situacao", new { ativo = false });
        Assert.Empty(await ElegiveisAsync(ana, solicitacao, cotacao));

        await admin.PutAsJsonAsync($"/alcadas/{alcada}/situacao", new { ativo = true });
        await admin.PutAsJsonAsync($"/alcadas/{alcada}", new { valor = 100 });
        Assert.Empty(await ElegiveisAsync(ana, solicitacao, cotacao));

        await admin.PutAsJsonAsync($"/alcadas/{alcada}", new { valor = 50000 });
        Assert.Equal([Carla], await ElegiveisAsync(ana, solicitacao, cotacao));

        Assert.Equal(HttpStatusCode.NoContent, (await ana.PostAsJsonAsync($"/solicitacoes/{solicitacao}/escolher",
            new { idCotacao = cotacao, idAprovador = Carla, motivo = (string?)null })).StatusCode);

        await admin.PutAsJsonAsync($"/alcadas/{alcada}/situacao", new { ativo = false });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await carla.PostAsync($"/solicitacoes/{solicitacao}/aprovar", null)).StatusCode);

        await admin.PutAsJsonAsync($"/alcadas/{alcada}/situacao", new { ativo = true });
        Assert.Equal(HttpStatusCode.NoContent, (await carla.PostAsync($"/solicitacoes/{solicitacao}/aprovar", null)).StatusCode);
        Assert.Equal("A", await api.SqlAsync<string>("SELECT situacao FROM cmp_solicitacao WHERE id = @solicitacao", new { solicitacao }));
    }

    [Fact]
    public async Task Lote_cria_todas_as_combinacoes_e_so_substitui_as_existentes_quando_pedido()
    {
        var admin = await api.ClienteAsync("admin");
        long[] departamentos = [await DepartamentosTests.CriarAsync(admin), await DepartamentosTests.CriarAsync(admin)];
        long[] filiais = [Matriz, 2];

        Assert.Equal((4, 0, 0), await ResultadoAsync(LoteAsync(admin, [.. departamentos, departamentos[0]], filiais, 7000)));
        Assert.Equal((0, 0, 4), await ResultadoAsync(LoteAsync(admin, departamentos, filiais, 9000)));
        Assert.Equal(4L, await ContarDaCarlaAsync(departamentos, 7000, ativas: true));

        var terceiro = await DepartamentosTests.CriarAsync(admin);
        long[] todos = [.. departamentos, terceiro];
        Assert.Equal((2, 4, 0), await ResultadoAsync(LoteAsync(admin, todos, filiais, 9000, substituir: true, ativo: false)));
        Assert.Equal(6L, await ContarDaCarlaAsync(todos, 9000, ativas: false));
        Assert.Equal((0, 0, 6), await ResultadoAsync(LoteAsync(admin, todos, filiais, 9000, substituir: true, ativo: false)));

        var alcada = (await (await admin.GetAsync("/alcadas")).JsonAsync()).EnumerateArray()
            .First(a => a.GetProperty("idDepartamento").GetInt64() == terceiro);
        Assert.Equal("carla", alcada.GetProperty("login").GetString());
        Assert.Equal("Coordenadora de TI", alcada.GetProperty("cargo").GetString());

        var acoes = await api.SqlAsync<string>("""
            SELECT string_agg(l.acao, ',' ORDER BY l.id)
              FROM ger_log l
              JOIN cmp_alcada a ON a.id = l.id_registro
             WHERE l.entidade = 'ALCADA' AND l.origem = 'LOTE' AND a.id_departamento = @departamento AND a.id_filial = @Matriz
            """, new { departamento = departamentos[0], Matriz });
        Assert.Equal("CRIACAO,ALTERACAO,INATIVACAO", acoes);
    }

    [Fact]
    public async Task Lote_respeita_limite_referencias_ativas_e_permissao()
    {
        var admin = await api.ClienteAsync("admin");
        var departamento = await DepartamentosTests.CriarAsync(admin);

        Assert.Equal(HttpStatusCode.BadRequest, (await LoteAsync(admin, [.. Enumerable.Range(1, 201).Select(i => (long)i)], [Matriz], 1000)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await LoteAsync(admin, [], [Matriz], 1000)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await LoteAsync(admin, [departamento], [Matriz], 0)).StatusCode);

        var inativo = await DepartamentosTests.CriarAsync(admin);
        await admin.PutAsJsonAsync($"/departamentos/{inativo}/situacao", new { ativo = false });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await LoteAsync(admin, [departamento, inativo], [Matriz], 1000)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await LoteAsync(admin, [departamento], [Matriz, 999999999], 1000)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await LoteAsync(admin, [departamento], [Matriz], 1000, idUsuario: 999999999)).StatusCode);
        Assert.Equal(0L, await api.SqlAsync<long>("SELECT count(*) FROM cmp_alcada WHERE id_departamento = @departamento", new { departamento }));

        Assert.Equal(HttpStatusCode.Forbidden, (await LoteAsync(await api.ClienteAsync("carla"), [departamento], [Matriz], 1000)).StatusCode);
    }

    [Fact]
    public async Task Cada_alteracao_fica_registrada_no_log()
    {
        var admin = await api.ClienteAsync("admin");
        var departamento = await DepartamentosTests.CriarAsync(admin);
        var id = await CriarAsync(admin, Carla, departamento, Matriz, 1000);
        await admin.PutAsJsonAsync($"/alcadas/{id}", new { valor = 1500 });
        await admin.PutAsJsonAsync($"/alcadas/{id}/situacao", new { ativo = false });

        var acoes = await api.SqlAsync<string>(
            "SELECT string_agg(acao, ',' ORDER BY id) FROM ger_log WHERE entidade = 'ALCADA' AND id_registro = @id", new { id });
        Assert.Equal("CRIACAO,ALTERACAO,INATIVACAO", acoes);
    }
}
