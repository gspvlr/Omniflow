using Omniflow.Application.Cotacoes;
using Omniflow.Application.Dtos.Cotacoes;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Exceptions;

namespace Omniflow.Tests;

public class RegrasPropostaTests
{
    private static readonly SolicitacaoDto Solicitacao = new()
    {
        Itens = [new SolicitacaoItemDto { Id = 10 }, new SolicitacaoItemDto { Id = 11 }]
    };

    private static CotacaoDadosInput Proposta(decimal desconto = 0, decimal frete = 0, params CotacaoItemInput[] itens) =>
        new(1, "30 dias", "Boleto", 10, null, frete, desconto, null, itens.ToList());

    private static CotacaoItemInput Item(long id, decimal quantidade, decimal unitario, decimal desconto = 0) =>
        new(id, true, quantidade, unitario, desconto, null, null);

    private static CotacaoItemInput Indisponivel(long id) => new(id, false, 5, 99, 1, "x", null);

    [Fact]
    public void Calcula_totais_com_arredondamento_desconto_e_frete()
    {
        var calculada = RegrasProposta.Calcular(Proposta(240, 100, Item(10, 3, 4500, 500), Item(11, 3, 79.995m)));

        Assert.Equal(13000m, calculada.Itens[0].ValorTotal);
        Assert.Equal(239.99m, calculada.Itens[1].ValorTotal);
        Assert.Equal(13239.99m, calculada.ValorSubtotal);
        Assert.Equal(13099.99m, calculada.ValorTotal);
    }

    [Fact]
    public void Item_indisponivel_zera_quantidade_e_valores()
    {
        var item = RegrasProposta.Calcular(Proposta(0, 0, Item(10, 1, 10), Indisponivel(11))).Itens[1];

        Assert.False(item.Disponivel);
        Assert.Equal(0, item.Quantidade);
        Assert.Equal(0, item.ValorTotal);
    }

    [Fact]
    public void Proposta_completa_e_valida_passa()
    {
        RegrasProposta.Validar(Solicitacao, RegrasProposta.Calcular(Proposta(0, 0, Item(10, 1, 10), Indisponivel(11))));
    }

    private static CotacaoDto Cotacao(decimal total, bool completa) => new()
    {
        ValorTotal = total,
        Itens = [new CotacaoItemDto { Disponivel = true }, new CotacaoItemDto { Disponivel = completa }]
    };

    [Fact]
    public void Menor_valor_considera_so_propostas_completas()
    {
        var incompletaBarata = Cotacao(7160, completa: false);
        var completa = Cotacao(8400, completa: true);
        var completaCara = Cotacao(8460, completa: true);

        var referencia = RegrasProposta.MarcarMenorValor([incompletaBarata, completa, completaCara]);

        Assert.Equal(8400, referencia);
        Assert.True(completa.MenorValor);
        Assert.False(incompletaBarata.MenorValor);
        Assert.False(incompletaBarata.Completa);
        Assert.False(completaCara.MenorValor);
    }

    [Fact]
    public void Sem_proposta_completa_a_referencia_e_a_menor_de_todas_e_empates_valem_para_ambas()
    {
        var a = Cotacao(500, completa: false);
        var b = Cotacao(500, completa: false);
        var c = Cotacao(900, completa: false);

        Assert.Equal(500, RegrasProposta.MarcarMenorValor([a, b, c]));
        Assert.True(a.MenorValor && b.MenorValor);
        Assert.False(c.MenorValor);
    }

    [Theory]
    [InlineData("529.982.247-25", true)]
    [InlineData("52998224725", true)]
    [InlineData("52998224724", false)]
    [InlineData("11111111111", false)]
    [InlineData("123", false)]
    public void Cpf_confere_digitos_verificadores(string cpf, bool valido) =>
        Assert.Equal(valido, Omniflow.Application.Comum.Documentos.CpfValido(cpf));

    [Theory]
    [InlineData("faltando")]
    [InlineData("repetido")]
    [InlineData("estranho")]
    [InlineData("tudo indisponível")]
    [InlineData("desconto maior")]
    public void Proposta_invalida_e_rejeitada(string caso)
    {
        var dados = caso switch
        {
            "faltando" => Proposta(0, 0, Item(10, 1, 10)),
            "repetido" => Proposta(0, 0, Item(10, 1, 10), Item(10, 1, 10), Item(11, 1, 10)),
            "estranho" => Proposta(0, 0, Item(10, 1, 10), Item(99, 1, 10)),
            "tudo indisponível" => Proposta(0, 0, Indisponivel(10), Indisponivel(11)),
            _ => Proposta(50, 0, Item(10, 1, 10), Item(11, 1, 10))
        };

        Assert.Throws<RegraNegocioException>(() => RegrasProposta.Validar(Solicitacao, RegrasProposta.Calcular(dados)));
    }
}
