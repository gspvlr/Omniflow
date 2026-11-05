using System.Net;
using System.Net.Http.Json;
using Dapper;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Omniflow.Application.Comum;

namespace Omniflow.Tests;

[Collection("api")]
public class SeedDemonstracaoTests(ApiFixture api)
{
    private async Task<List<string>> ListarAsync(string sql)
    {
        await using var conexao = await api.Services.GetRequiredService<NpgsqlDataSource>().OpenConnectionAsync();
        return (await conexao.QueryAsync<string>(sql)).ToList();
    }

    [Fact]
    public async Task Todo_documento_de_fornecedor_e_cnpj_de_filial_no_banco_e_valido()
    {
        var invalidos = (await ListarAsync("SELECT documento FROM cmp_fornecedor"))
            .Where(d => !Documentos.DocumentoValido(d))
            .Concat((await ListarAsync("SELECT cnpj FROM ger_filial")).Where(c => !Documentos.CnpjValido(c)))
            .ToList();
        Assert.Empty(invalidos);
    }

    [Fact]
    public async Task Demonstracao_tem_departamentos_e_fornecedores_ativos()
    {
        var departamentos = await ListarAsync("SELECT nome FROM ger_departamento WHERE ativo");
        foreach (var nome in new[] { "Financeiro", "Recursos Humanos", "Logística" })
            Assert.Contains(nome, departamentos);

        var fornecedores = await ListarAsync("SELECT razao_social FROM cmp_fornecedor WHERE ativo");
        foreach (var razao in new[]
                 {
                     "Delta Informática Ltda", "Épsilon Móveis Corporativos Ltda", "Zeta Papelaria e Escritório Ltda",
                     "Eta Manutenção Predial Ltda", "Teta Transportes e Logística Ltda"
                 })
            Assert.Contains(razao, fornecedores);
    }

    [Theory]
    [InlineData("eduardo")]
    [InlineData("helena")]
    [InlineData("igor")]
    public async Task Usuarios_da_demonstracao_entram_com_a_senha_padrao(string login)
    {
        var resposta = await api.CreateClient().PostAsJsonAsync("/auth/login", new { login, senha = ApiFixture.Senha });
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
    }

    [Fact]
    public async Task Demonstracao_traz_historico_encerrado_com_oc_recebida_e_cancelada()
    {
        var recebida = await api.SqlAsync<string>("""
            SELECT o.situacao FROM cmp_ordem o JOIN cmp_solicitacao s ON s.id = o.id_solicitacao
             WHERE s.titulo = 'Cadeiras ergonômicas para o RH'
            """);
        var cancelada = await api.SqlAsync<string>("""
            SELECT o.situacao FROM cmp_ordem o JOIN cmp_solicitacao s ON s.id = o.id_solicitacao
             WHERE s.titulo = 'Impressora multifuncional do Financeiro'
            """);
        Assert.Equal("R", recebida);
        Assert.Equal("X", cancelada);
    }

    [Fact]
    public async Task Demonstracao_nao_mexe_nas_alcadas_dos_departamentos_originais()
    {
        var total = await api.SqlAsync<long>("SELECT count(*) FROM cmp_alcada WHERE id_departamento IN (1, 2, 3)");
        Assert.Equal(6L, total);
    }
}
