using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class PerfilTests(ApiFixture api)
{
    private const string Png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

    private static Task<HttpResponseMessage> FotoAsync(HttpClient cliente, string? foto) =>
        cliente.PutAsJsonAsync("/perfil/foto", new { foto });

    [Fact]
    public async Task Traz_o_usuario_logado_com_os_nomes_de_departamento_filial_e_gestor()
    {
        var perfil = await (await (await api.ClienteAsync("helena")).GetAsync("/perfil")).JsonAsync();

        Assert.Equal(7L, perfil.GetProperty("id").GetInt64());
        Assert.Equal("Helena Costa", perfil.GetProperty("nome").GetString());
        Assert.Equal("helena", perfil.GetProperty("login").GetString());
        Assert.Equal("helena@omniflow.local", perfil.GetProperty("email").GetString());
        Assert.Equal("Analista de RH", perfil.GetProperty("cargo").GetString());
        Assert.Equal("1055", perfil.GetProperty("matricula").GetString());
        Assert.Equal("Recursos Humanos", perfil.GetProperty("departamento").GetString());
        Assert.Equal("Matriz Curitiba", perfil.GetProperty("filial").GetString());
        Assert.Equal("Eduardo Nunes", perfil.GetProperty("gestor").GetString());
        Assert.Equal(JsonValueKind.Null, perfil.GetProperty("foto").ValueKind);
    }

    [Fact]
    public async Task Foto_aceita_so_imagem_em_data_url_aparece_no_auth_eu_e_pode_ser_removida()
    {
        var igor = await api.ClienteAsync("igor");

        Assert.Equal(HttpStatusCode.NoContent, (await FotoAsync(igor, Png)).StatusCode);
        Assert.Equal(Png, (await (await igor.GetAsync("/perfil")).JsonAsync()).GetProperty("foto").GetString());
        Assert.Equal(Png, (await (await igor.GetAsync("/auth/eu")).JsonAsync()).GetProperty("foto").GetString());

        Assert.Equal(HttpStatusCode.BadRequest, (await FotoAsync(igor, "data:image/gif;base64,R0lGODlhAQABAAAAACw=")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await FotoAsync(igor, "data:image/png;base64,não é base64")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await FotoAsync(igor, "data:image/png;base64," + new string('A', 400_000))).StatusCode);
        Assert.Equal(Png, (await (await igor.GetAsync("/perfil")).JsonAsync()).GetProperty("foto").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await FotoAsync(igor, null)).StatusCode);
        Assert.Equal(JsonValueKind.Null, (await (await igor.GetAsync("/auth/eu")).JsonAsync()).GetProperty("foto").ValueKind);
    }

    [Fact]
    public async Task Contato_grava_so_os_digitos_e_recusa_numero_sem_ddd()
    {
        var eduardo = await api.ClienteAsync("eduardo");

        Assert.Equal(HttpStatusCode.NoContent, (await eduardo.PutAsJsonAsync("/perfil/contato", new { telefone = "(41) 3030-1021", celular = "(41) 99999-0006" })).StatusCode);
        var perfil = await (await eduardo.GetAsync("/perfil")).JsonAsync();
        Assert.Equal("4130301021", perfil.GetProperty("telefone").GetString());
        Assert.Equal("41999990006", perfil.GetProperty("celular").GetString());

        Assert.Equal(HttpStatusCode.BadRequest, (await eduardo.PutAsJsonAsync("/perfil/contato", new { telefone = "3030-1021", celular = "41999990006" })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await eduardo.PutAsJsonAsync("/perfil/contato", new { telefone = "", celular = "41999990006" })).StatusCode);
        Assert.Equal(JsonValueKind.Null, (await (await eduardo.GetAsync("/perfil")).JsonAsync()).GetProperty("telefone").ValueKind);
        Assert.Equal(2L, await api.SqlAsync<long>(
            "SELECT count(*) FROM ger_log WHERE entidade = 'USUARIO' AND id_registro = 6 AND acao = 'ALTERACAO' AND origem = 'PERFIL'"));
    }
}
