using System.Net;
using System.Net.Http.Json;
using Npgsql;
using Omniflow.API.Infra;

namespace Omniflow.Tests;

[Collection("api")]
public class TratamentoErrosTests(ApiFixture api)
{
    private static PostgresException Banco(string codigo, string? restricao = null, string? detalhe = null) =>
        new("falha", "ERROR", "ERROR", codigo, detail: detalhe, constraintName: restricao);

    [Fact]
    public void Duplicado_conhecido_vira_409_com_mensagem_do_campo()
    {
        var (status, _, detalhe) = TratadorExcecoes.Classificar(Banco(PostgresErrorCodes.UniqueViolation, "uk_ger_usuario_login"));
        Assert.Equal(409, status);
        Assert.Equal("Já existe um usuário com esse login.", detalhe);
    }

    [Fact]
    public void Duplicado_desconhecido_usa_mensagem_generica()
    {
        var (status, _, detalhe) = TratadorExcecoes.Classificar(Banco(PostgresErrorCodes.UniqueViolation, "outra"));
        Assert.Equal(409, status);
        Assert.Equal("Já existe um registro com esses dados.", detalhe);
    }

    [Fact]
    public void Registro_em_uso_nao_pode_ser_removido()
    {
        var (status, _, detalhe) = TratadorExcecoes.Classificar(Banco(PostgresErrorCodes.ForeignKeyViolation, detalhe: "Key (id)=(1) is still referenced from table x."));
        Assert.Equal(409, status);
        Assert.Contains("em uso", detalhe);
    }

    [Fact]
    public void Concorrencia_vira_409_e_banco_fora_vira_503()
    {
        Assert.Equal(409, TratadorExcecoes.Classificar(Banco(PostgresErrorCodes.DeadlockDetected)).Status);
        Assert.Equal(503, TratadorExcecoes.Classificar(new NpgsqlException("conexão recusada")).Status);
        Assert.Equal(503, TratadorExcecoes.Classificar(new TimeoutException()).Status);
    }

    [Fact]
    public void Erro_inesperado_nao_vaza_mensagem_interna()
    {
        var (status, _, detalhe) = TratadorExcecoes.Classificar(new InvalidOperationException("senha do banco: x"));
        Assert.Equal(500, status);
        Assert.DoesNotContain("senha", detalhe);
    }

    [Fact]
    public async Task Sem_login_responde_problem_details_401()
    {
        var resposta = await api.CreateClient().GetAsync("/auth/eu");
        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        Assert.Equal("application/problem+json", resposta.Content.Headers.ContentType?.MediaType);
        var corpo = await resposta.Content.ReadFromJsonAsync<Dictionary<string, object>>();
        Assert.Equal(401, ((System.Text.Json.JsonElement)corpo!["status"]).GetInt32());
    }
}
