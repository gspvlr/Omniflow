using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Omniflow.Tests;

[Collection("api")]
public class PermissoesTests(ApiFixture api)
{
    private const long Matriz = 1;

    private async Task<(long id, string login)> CriarUsuarioAsync(HttpClient admin, string nome, params (long filial, long modulo)[] permissoes)
    {
        var sufixo = GeradorDocumentos.Sufixo();
        var login = $"{nome.ToLowerInvariant()}.{sufixo}";
        var criado = await admin.PostAsJsonAsync("/usuarios", new
        {
            nome = $"{nome} Permissões",
            cpf = GeradorDocumentos.NovoCpf(),
            email = $"{login}@omniflow.local",
            login,
            idDepartamento = 3,
            idFilial = Matriz,
            eGestor = false,
            permissoes = permissoes.Select(p => new { idFilial = p.filial, idModulo = p.modulo }).ToArray()
        });
        Assert.Equal(HttpStatusCode.Created, criado.StatusCode);
        await api.SqlAsync<int>("UPDATE ger_usuario SET senha_hash = (SELECT senha_hash FROM ger_usuario WHERE id = 1) WHERE login = @login", new { login });
        return ((await criado.JsonAsync()).GetProperty("id").GetInt64(), login);
    }

    private static async Task<JsonElement> PermissoesAsync(HttpClient cliente, long id) =>
        await (await cliente.GetAsync($"/permissoes/usuarios/{id}")).JsonAsync();

    [Fact]
    public async Task Salvar_copiar_e_em_massa_respeitam_as_regras()
    {
        var admin = await api.ClienteAsync("admin");
        var (idHugo, _) = await CriarUsuarioAsync(admin, "Hugo", (Matriz, 1));
        var (idIris, _) = await CriarUsuarioAsync(admin, "Iris", (Matriz, 1));

        var catalogo = await (await admin.GetAsync("/permissoes/catalogo")).JsonAsync();
        Assert.Contains(catalogo.GetProperty("funcoes").EnumerateArray(), f => f.GetProperty("descricao").GetString() == "Devolver à fila");
        Assert.Contains(catalogo.GetProperty("modulos").EnumerateArray(), m => m.GetProperty("id").GetInt64() == 16 && !m.GetProperty("menu").GetBoolean());

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/permissoes/usuarios/{idHugo}", new
        {
            modulos = new[] { new { idFilial = Matriz, idModulo = 1 }, new { idFilial = Matriz, idModulo = 2 } },
            funcoes = new[] { 1 }
        })).StatusCode);
        var hugo = await PermissoesAsync(admin, idHugo);
        Assert.Equal(2, hugo.GetProperty("modulos").GetArrayLength());
        Assert.Equal(1, hugo.GetProperty("funcoes")[0].GetInt64());

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync("/permissoes/copiar", new { idOrigem = idHugo, destinos = new[] { idIris }, somar = false })).StatusCode);
        Assert.Equal(2, (await PermissoesAsync(admin, idIris)).GetProperty("modulos").GetArrayLength());

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync("/permissoes/massa", new
        {
            usuarios = new[] { idHugo, idIris }, modulos = new[] { 2L }, filiais = new[] { Matriz }, funcoes = new[] { 1L }, liberar = false
        })).StatusCode);
        var iris = await PermissoesAsync(admin, idIris);
        Assert.Equal(1, iris.GetProperty("modulos").GetArrayLength());
        Assert.Equal(0, iris.GetProperty("funcoes").GetArrayLength());

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PutAsJsonAsync("/permissoes/usuarios/1", new { modulos = Array.Empty<object>(), funcoes = Array.Empty<long>() })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await (await api.ClienteAsync("ana")).GetAsync("/permissoes/catalogo")).StatusCode);
        Assert.Equal("PERMISSOES", await api.SqlAsync<string>(
            "SELECT acao FROM ger_log WHERE entidade = 'USUARIO' AND id_registro = @idIris ORDER BY id DESC LIMIT 1", new { idIris }));
    }

    [Fact]
    public async Task Devolver_exige_a_funcao_e_visao_geral_mostra_as_aprovacoes()
    {
        var admin = await api.ClienteAsync("admin");
        var (idJoao, login) = await CriarUsuarioAsync(admin, "Joao", (Matriz, 1), (Matriz, 2));
        var joao = await api.ClienteAsync(login);
        var id = await Cenario.CriarEnviadaAsync(await api.ClienteAsync("ana"));
        Assert.Equal(HttpStatusCode.NoContent, (await joao.PostAsync($"/solicitacoes/{id}/assumir", null)).StatusCode);

        Assert.Equal(HttpStatusCode.Forbidden, (await joao.PostAsJsonAsync($"/solicitacoes/{id}/devolver", new { motivo = "Fora da minha categoria" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsJsonAsync("/permissoes/massa", new
        {
            usuarios = new[] { idJoao }, modulos = Array.Empty<long>(), filiais = Array.Empty<long>(), funcoes = new[] { 1L }, liberar = true
        })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await joao.PostAsJsonAsync($"/solicitacoes/{id}/devolver", new { motivo = "Fora da minha categoria" })).StatusCode);

        Assert.Equal(HttpStatusCode.Forbidden, (await joao.GetAsync("/aprovacoes/geral")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/aprovacoes/geral")).StatusCode);
        var eu = await (await admin.GetAsync("/auth/eu")).JsonAsync();
        Assert.Contains(eu.GetProperty("funcoes").EnumerateArray(), f => f.GetInt64() == 2);
    }
}
