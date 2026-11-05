using Omniflow.Application.Comum;

namespace Omniflow.Tests;

public class DocumentosTests
{
    [Theory]
    [InlineData("11222333000181")]
    [InlineData("11.222.333/0002-62")]
    [InlineData("22333444000181")]
    [InlineData("33444555000181")]
    [InlineData("44555666000181")]
    public void Cnpj_valido_com_ou_sem_mascara(string cnpj) => Assert.True(Documentos.CnpjValido(cnpj));

    [Theory]
    [InlineData("22333444000110")]
    [InlineData("11222333000182")]
    [InlineData("00000000000000")]
    [InlineData("1122233300018")]
    [InlineData("112223330001811")]
    [InlineData("")]
    [InlineData(null)]
    public void Cnpj_invalido(string? cnpj) => Assert.False(Documentos.CnpjValido(cnpj));

    [Fact]
    public void Cnpj_e_cpf_gerados_nos_testes_passam_na_validacao()
    {
        for (var i = 0; i < 200; i++)
        {
            Assert.True(Documentos.CnpjValido(GeradorDocumentos.NovoCnpj()));
            Assert.True(Documentos.CpfValido(GeradorDocumentos.NovoCpf()));
        }
    }

    [Theory]
    [InlineData("52998224725", true)]
    [InlineData("529.982.247-25", true)]
    [InlineData("11222333000181", true)]
    [InlineData("11.222.333/0001-81", true)]
    [InlineData("52998224724", false)]
    [InlineData("22333444000110", false)]
    [InlineData("123", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void Documento_aceita_cpf_ou_cnpj(string? documento, bool esperado) =>
        Assert.Equal(esperado, Documentos.DocumentoValido(documento));
}
