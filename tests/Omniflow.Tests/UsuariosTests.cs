using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using Omniflow.Application.Comum;

namespace Omniflow.Tests;

[Collection("api")]
public partial class UsuariosTests(ApiFixture api)
{
    private const string SenhaNova = "Compras2026";

    [GeneratedRegex(@"definir-senha/([A-Za-z0-9_-]{43})")]
    private static partial Regex LinkSenha();

    private static string NovoCpf()
    {
        while (true)
        {
            var baseCpf = string.Concat(Enumerable.Range(0, 9).Select(_ => Random.Shared.Next(10)));
            for (var dv = 0; dv < 100; dv++)
            {
                var cpf = baseCpf + dv.ToString("D2");
                if (Documentos.CpfValido(cpf))
                    return cpf;
            }
        }
    }

    private static object Dados(string cpf, string sufixo, long? idGestor = null, object[]? permissoes = null) => new
    {
        nome = "Fernanda Teste Silva",
        cpf = $"{cpf[..3]}.{cpf[3..6]}.{cpf[6..9]}-{cpf[9..]}",
        email = $"fernanda.{sufixo}@omniflow.local",
        login = $"fernanda.{sufixo}",
        matricula = "2001",
        telefone = "(41) 3333-1000",
        celular = "(41) 99999-1000",
        cargo = "Analista de compras",
        dataAdmissao = DateTime.Today,
        idDepartamento = 3,
        idFilial = 1,
        idGestor,
        idSupervisor = 5L,
        eGestor = false,
        permissoes = permissoes ?? [new { idFilial = 1, idModulo = 1 }]
    };

    [Fact]
    public async Task Quem_administra_uma_filial_nao_se_promove_nem_toma_conta_de_fora()
    {
        await api.SqlAsync<int>("INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo) VALUES (4, 1, 10) ON CONFLICT DO NOTHING");
        try
        {
            var carla = await api.ClienteAsync("carla");

            var outraFilial = await carla.PostAsJsonAsync("/usuarios", Dados(NovoCpf(), Guid.NewGuid().ToString("N")[..8], permissoes: [new { idFilial = 2, idModulo = 10 }]));
            Assert.Equal(HttpStatusCode.Forbidden, outraFilial.StatusCode);

            var mesmaFilial = await carla.PostAsJsonAsync("/usuarios", Dados(NovoCpf(), Guid.NewGuid().ToString("N")[..8]));
            Assert.Equal(HttpStatusCode.Created, mesmaFilial.StatusCode);

            Assert.Equal(HttpStatusCode.Forbidden, (await carla.PutAsJsonAsync("/usuarios/1", Dados(NovoCpf(), "admin"))).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await carla.PostAsync("/usuarios/1/reenviar-acesso", null)).StatusCode);

            var promocao = await carla.PutAsJsonAsync("/usuarios/4", Dados(NovoCpf(), "carla", permissoes: [new { idFilial = 1, idModulo = 10 }, new { idFilial = 1, idModulo = 14 }]));
            Assert.Equal(HttpStatusCode.UnprocessableEntity, promocao.StatusCode);
        }
        finally
        {
            await api.SqlAsync<int>("DELETE FROM ger_usuario_modulo WHERE id_usuario = 4 AND id_filial = 1 AND id_modulo = 10");
        }
    }

    private string TokenDoUltimoEmail(string para) =>
        LinkSenha().Match(api.Emails.Enviados.Last(e => e.Para == para).Html).Groups[1].Value;

    private async Task<(long id, string login, string email)> CriarAsync(long? idGestor = null)
    {
        var sufixo = Guid.NewGuid().ToString("N")[..8];
        var resposta = await (await api.ClienteAsync("admin")).PostAsJsonAsync("/usuarios", Dados(NovoCpf(), sufixo, idGestor));
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var corpo = await resposta.JsonAsync();
        Assert.True(corpo.GetProperty("emailEnviado").GetBoolean());
        return (corpo.GetProperty("id").GetInt64(), $"fernanda.{sufixo}", $"fernanda.{sufixo}@omniflow.local");
    }

    [Fact]
    public async Task So_quem_tem_o_modulo_de_usuarios_acessa_o_cadastro()
    {
        Assert.Equal(HttpStatusCode.Forbidden, (await (await api.ClienteAsync("ana")).GetAsync("/usuarios")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await (await api.ClienteAsync("admin")).GetAsync("/usuarios")).StatusCode);
    }

    [Fact]
    public async Task Novo_usuario_recebe_link_define_a_senha_e_entra()
    {
        var (id, login, email) = await CriarAsync();
        var token = TokenDoUltimoEmail(email);
        var publico = api.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await publico.PostAsJsonAsync("/auth/login", new { login, senha = "" + Guid.NewGuid() })).StatusCode);

        var link = await (await publico.GetAsync($"/auth/definir-senha/{token}")).JsonAsync();
        Assert.Equal("Fernanda", link.GetProperty("nome").GetString());
        Assert.Equal("D", link.GetProperty("finalidade").GetString());

        Assert.Equal(HttpStatusCode.BadRequest, (await publico.PostAsJsonAsync("/auth/definir-senha", new { token, novaSenha = "curta" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await publico.PostAsJsonAsync("/auth/definir-senha", new { token, novaSenha = SenhaNova })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await publico.PostAsJsonAsync("/auth/definir-senha", new { token, novaSenha = SenhaNova })).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await publico.PostAsJsonAsync("/auth/login", new { login, senha = SenhaNova })).StatusCode);

        var cadastro = await (await (await api.ClienteAsync("admin")).GetAsync($"/usuarios/{id}")).JsonAsync();
        Assert.Equal(11, cadastro.GetProperty("cpf").GetString()!.Length);
        Assert.Equal("4133331000", cadastro.GetProperty("telefone").GetString());
        Assert.Equal("Diego Martins", cadastro.GetProperty("supervisor").GetString());
        Assert.Equal(1, cadastro.GetProperty("permissoes").GetArrayLength());
    }

    [Fact]
    public async Task Esqueci_senha_envia_link_so_para_quem_existe_e_responde_igual()
    {
        var (_, login, email) = await CriarAsync();
        var publico = api.CreateClient();
        var antes = api.Emails.Enviados.Count;

        Assert.Equal(HttpStatusCode.Accepted, (await publico.PostAsJsonAsync("/auth/esqueci-senha", new { identificacao = "ninguem@lugar.nenhum" })).StatusCode);
        Assert.Equal(antes, api.Emails.Enviados.Count);

        Assert.Equal(HttpStatusCode.Accepted, (await publico.PostAsJsonAsync("/auth/esqueci-senha", new { identificacao = login })).StatusCode);
        var token = TokenDoUltimoEmail(email);
        Assert.Equal("R", (await (await publico.GetAsync($"/auth/definir-senha/{token}")).JsonAsync()).GetProperty("finalidade").GetString());

        await publico.PostAsJsonAsync("/auth/esqueci-senha", new { identificacao = email });
        Assert.Equal(HttpStatusCode.NotFound, (await publico.GetAsync($"/auth/definir-senha/{token}")).StatusCode);
    }

    [Fact]
    public async Task Cadastro_valida_cpf_duplicidade_e_hierarquia()
    {
        var admin = await api.ClienteAsync("admin");
        var sufixo = Guid.NewGuid().ToString("N")[..8];

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostAsJsonAsync("/usuarios", Dados("12345678900", sufixo))).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PostAsJsonAsync("/usuarios", Dados("39053344705", sufixo))).StatusCode);

        var (chefe, _, _) = await CriarAsync();
        var (subordinado, _, _) = await CriarAsync(idGestor: chefe);
        var chefeAtual = await (await admin.GetAsync($"/usuarios/{chefe}")).JsonAsync();

        var ciclo = await admin.PutAsJsonAsync($"/usuarios/{chefe}", Dados(chefeAtual.GetProperty("cpf").GetString()!,
            chefeAtual.GetProperty("login").GetString()!.Split('.')[1], idGestor: subordinado));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, ciclo.StatusCode);
        Assert.Contains("ciclo", (await ciclo.JsonAsync()).GetProperty("detail").GetString());

        var proprio = await admin.PutAsJsonAsync($"/usuarios/{chefe}", Dados(chefeAtual.GetProperty("cpf").GetString()!,
            chefeAtual.GetProperty("login").GetString()!.Split('.')[1], idGestor: chefe));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, proprio.StatusCode);
    }

    [Fact]
    public async Task Usuario_inativo_nao_entra_e_ninguem_se_inativa()
    {
        var admin = await api.ClienteAsync("admin");
        var (id, login, email) = await CriarAsync();
        await api.CreateClient().PostAsJsonAsync("/auth/definir-senha", new { token = TokenDoUltimoEmail(email), novaSenha = SenhaNova });

        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await admin.PutAsJsonAsync("/usuarios/1/situacao", new { ativo = false })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/usuarios/{id}/situacao", new { ativo = false })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.CreateClient().PostAsJsonAsync("/auth/login", new { login, senha = SenhaNova })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/usuarios/{id}/situacao", new { ativo = true })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await api.CreateClient().PostAsJsonAsync("/auth/login", new { login, senha = SenhaNova })).StatusCode);
    }

    [Fact]
    public async Task Cinco_senhas_erradas_bloqueiam_a_conta_e_o_link_desbloqueia()
    {
        var (_, login, email) = await CriarAsync();
        var publico = api.CreateClient();
        await publico.PostAsJsonAsync("/auth/definir-senha", new { token = TokenDoUltimoEmail(email), novaSenha = SenhaNova });

        for (var i = 0; i < 5; i++)
            Assert.Equal(HttpStatusCode.Unauthorized, (await publico.PostAsJsonAsync("/auth/login", new { login, senha = "Errada2026x" })).StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await publico.PostAsJsonAsync("/auth/login", new { login, senha = SenhaNova })).StatusCode);

        await publico.PostAsJsonAsync("/auth/esqueci-senha", new { identificacao = login });
        Assert.Equal(HttpStatusCode.NoContent, (await publico.PostAsJsonAsync("/auth/definir-senha", new { token = TokenDoUltimoEmail(email), novaSenha = SenhaNova + "!" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await publico.PostAsJsonAsync("/auth/login", new { login, senha = SenhaNova + "!" })).StatusCode);
    }

    [Fact]
    public async Task Inativar_ou_trocar_a_senha_derruba_a_sessao_aberta()
    {
        var admin = await api.ClienteAsync("admin");
        var (id, login, email) = await CriarAsync();
        var publico = api.CreateClient();
        await publico.PostAsJsonAsync("/auth/definir-senha", new { token = TokenDoUltimoEmail(email), novaSenha = SenhaNova });

        async Task<HttpClient> SessaoAsync(string senha)
        {
            var token = (await (await publico.PostAsJsonAsync("/auth/login", new { login, senha })).JsonAsync()).GetProperty("token").GetString();
            var cliente = api.CreateClient();
            cliente.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
            return cliente;
        }

        var primeira = await SessaoAsync(SenhaNova);
        var segunda = await SessaoAsync(SenhaNova);
        Assert.Equal(HttpStatusCode.OK, (await primeira.GetAsync("/auth/eu")).StatusCode);

        var troca = await primeira.PostAsJsonAsync("/auth/trocar-senha", new { senhaAtual = SenhaNova, novaSenha = SenhaNova + "!" });
        Assert.Equal(HttpStatusCode.OK, troca.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await segunda.GetAsync("/auth/eu")).StatusCode);

        var renovada = api.CreateClient();
        renovada.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", (await troca.JsonAsync()).GetProperty("token").GetString());
        Assert.Equal(HttpStatusCode.OK, (await renovada.GetAsync("/auth/eu")).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsJsonAsync($"/usuarios/{id}/situacao", new { ativo = false })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await renovada.GetAsync("/auth/eu")).StatusCode);
    }

    [Fact]
    public async Task Escopo_de_filial_mascara_cpf_protege_alvo_sem_acesso_e_bloqueia_auto_gestor()
    {
        var admin = await api.ClienteAsync("admin");
        var sufixo1 = Guid.NewGuid().ToString("N")[..8];
        var sufixo2 = Guid.NewGuid().ToString("N")[..8];

        var semAcessoFilial2 = await admin.PostAsJsonAsync("/usuarios", new
        {
            nome = "Sem Acesso Filial 2",
            cpf = NovoCpf(),
            email = $"sem2.{sufixo2}@omniflow.local",
            login = $"sem2.{sufixo2}",
            idDepartamento = 3,
            idFilial = 2,
            eGestor = false,
            permissoes = Array.Empty<object>()
        });
        Assert.Equal(HttpStatusCode.Created, semAcessoFilial2.StatusCode);
        var idSemAcessoFilial2 = (await semAcessoFilial2.JsonAsync()).GetProperty("id").GetInt64();

        var (idFilial1, loginFilial1, emailFilial1) = await CriarAsync();
        await api.SqlAsync<int>("INSERT INTO ger_usuario_modulo (id_usuario, id_filial, id_modulo) VALUES (4, 1, 10) ON CONFLICT DO NOTHING");
        try
        {
            var carla = await api.ClienteAsync("carla");
            var lista = (await (await carla.GetAsync("/usuarios")).JsonAsync()).EnumerateArray().ToList();
            Assert.Contains(lista, u => u.GetProperty("id").GetInt64() == idFilial1);
            Assert.DoesNotContain(lista, u => u.GetProperty("id").GetInt64() == idSemAcessoFilial2);
            var resumo = lista.First(u => u.GetProperty("id").GetInt64() == idFilial1);
            Assert.Matches(@"^\*\*\*\.\d{3}\.\d{3}-\*\*$", resumo.GetProperty("cpf").GetString()!);

            Assert.Equal(HttpStatusCode.Forbidden, (await carla.GetAsync($"/usuarios/{idSemAcessoFilial2}")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await carla.PutAsJsonAsync($"/usuarios/{idSemAcessoFilial2}", Dados(NovoCpf(), sufixo1))).StatusCode);

            var detalhe = await (await carla.GetAsync($"/usuarios/{idFilial1}")).JsonAsync();
            var cpfOriginal = detalhe.GetProperty("cpf").GetString()!;
            var sufixoOriginal = loginFilial1.Split('.')[1];

            Assert.Equal(HttpStatusCode.UnprocessableEntity,
                (await carla.PutAsJsonAsync($"/usuarios/{idFilial1}", Dados(cpfOriginal, sufixoOriginal, idGestor: 4))).StatusCode);

            var publico = api.CreateClient();
            await publico.PostAsJsonAsync("/auth/definir-senha", new { token = TokenDoUltimoEmail(emailFilial1), novaSenha = SenhaNova });
            var tokenAlvo = (await (await publico.PostAsJsonAsync("/auth/login", new { login = loginFilial1, senha = SenhaNova })).JsonAsync()).GetProperty("token").GetString();
            var sessaoAlvo = api.CreateClient();
            sessaoAlvo.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", tokenAlvo);
            Assert.Equal(HttpStatusCode.OK, (await sessaoAlvo.GetAsync("/auth/eu")).StatusCode);

            var novoEmail = $"novo.{sufixo1}@omniflow.local";
            var editarEmail = await carla.PutAsJsonAsync($"/usuarios/{idFilial1}", new
            {
                nome = "Fernanda Teste Silva",
                cpf = cpfOriginal,
                email = novoEmail,
                login = loginFilial1,
                idDepartamento = 3,
                idFilial = 1,
                idGestor = (long?)null,
                idSupervisor = 5L,
                eGestor = false,
                permissoes = new[] { new { idFilial = 1, idModulo = 1 } }
            });
            Assert.Equal(HttpStatusCode.NoContent, editarEmail.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await sessaoAlvo.GetAsync("/auth/eu")).StatusCode);
            Assert.Contains(api.Emails.Enviados, e => e.Para == emailFilial1 && e.Assunto.Contains("e-mail", StringComparison.OrdinalIgnoreCase));
        }
        finally
        {
            await api.SqlAsync<int>("DELETE FROM ger_usuario_modulo WHERE id_usuario = 4 AND id_filial = 1 AND id_modulo = 10");
        }
    }

    [Fact]
    public async Task Sair_revoga_token_saude_vivo_responde_e_login_rehash_600k_e_trocar_senha_bloqueia()
    {
        var publico = api.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await publico.GetAsync("/saude/vivo")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await publico.GetAsync("/saude")).StatusCode);

        var (id, login, email) = await CriarAsync();
        await publico.PostAsJsonAsync("/auth/definir-senha", new { token = TokenDoUltimoEmail(email), novaSenha = SenhaNova });
        var sal = System.Security.Cryptography.RandomNumberGenerator.GetBytes(16);
        var hash100k = $"PBKDF2-SHA256$100000${Convert.ToBase64String(sal)}${Convert.ToBase64String(System.Security.Cryptography.Rfc2898DeriveBytes.Pbkdf2(ApiFixture.Senha, sal, 100_000, System.Security.Cryptography.HashAlgorithmName.SHA256, 32))}";
        await api.SqlAsync<int>("UPDATE ger_usuario SET senha_hash = @hash100k WHERE id = @id", new { id, hash100k });

        var loginOk = await publico.PostAsJsonAsync("/auth/login", new { login, senha = ApiFixture.Senha });
        Assert.Equal(HttpStatusCode.OK, loginOk.StatusCode);
        var hashAtual = await api.SqlAsync<string>("SELECT senha_hash FROM ger_usuario WHERE id = @id", new { id });
        Assert.StartsWith("PBKDF2-SHA256$600000$", hashAtual);

        var token = (await loginOk.JsonAsync()).GetProperty("token").GetString();
        var sessao = api.CreateClient();
        sessao.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        Assert.Equal(HttpStatusCode.OK, (await sessao.GetAsync("/auth/eu")).StatusCode);

        for (var i = 0; i < 5; i++)
            Assert.Equal(HttpStatusCode.UnprocessableEntity,
                (await sessao.PostAsJsonAsync("/auth/trocar-senha", new { senhaAtual = "Errada2026x", novaSenha = SenhaNova + "!" })).StatusCode);

        var bloqueada = await sessao.PostAsJsonAsync("/auth/trocar-senha", new { senhaAtual = ApiFixture.Senha, novaSenha = SenhaNova + "!" });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, bloqueada.StatusCode);
        Assert.Contains("Muitas tentativas", (await bloqueada.JsonAsync()).GetProperty("detail").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await sessao.PostAsync("/auth/sair", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await sessao.GetAsync("/auth/eu")).StatusCode);
    }
}
