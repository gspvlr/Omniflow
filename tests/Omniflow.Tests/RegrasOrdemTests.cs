using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Ordens;
using Omniflow.Domain;

namespace Omniflow.Tests;

public class RegrasOrdemTests
{
    private static readonly DateTime Previsao = DateTime.Today.AddDays(10);

    private static readonly OrdemDto Ordem = new()
    {
        ValorSubtotal = 1000,
        ValorAprovado = 1000,
        PrevisaoEntrega = Previsao,
        Itens =
        [
            new OrdemItemDto { Id = 1, Descricao = "Notebook", Quantidade = 3 },
            new OrdemItemDto { Id = 2, Descricao = "Mouse", Quantidade = 2 }
        ]
    };

    private static RespostaFornecedorInput Resposta(params RespostaItemInput[] itens) => new(false, null, itens.ToList());

    private static RespostaItemInput Item(long id, decimal quantidade, int diasPrazo = 5) =>
        new(id, quantidade, quantidade > 0 ? DateTime.Today.AddDays(diasPrazo) : null, null, null);

    [Fact]
    public void Token_e_aleatorio_e_so_o_hash_e_deterministico()
    {
        var (token1, hash1) = Seguranca.GerarToken();
        var (token2, _) = Seguranca.GerarToken();

        Assert.NotEqual(token1, token2);
        Assert.Equal(43, token1.Length);
        Assert.Equal(64, hash1.Length);
        Assert.Equal(hash1, Seguranca.HashToken(token1));
        Assert.NotEqual(token1, hash1);
    }

    [Fact]
    public void Total_soma_frete_e_tira_desconto_sem_passar_do_subtotal()
    {
        Assert.Equal(950, RegrasOrdem.CalcularTotal(Ordem, new OrdemDadosInput(null, null, null, null, 100, 50, null, null)));
        Assert.Equal(1000.01m, RegrasOrdem.CalcularTotal(Ordem, new OrdemDadosInput(null, null, null, null, 0, 0.01m, null, null)));
        Assert.Throws<RegraNegocioException>(() => RegrasOrdem.CalcularTotal(Ordem, new OrdemDadosInput(null, null, null, null, 1001, 2000, null, null)));
    }

    [Fact]
    public void Resposta_completa_no_prazo_confirma()
    {
        Assert.Equal(SituacaoOrdem.Confirmada, RegrasOrdem.AvaliarResposta(Ordem, Resposta(Item(1, 3), Item(2, 2, 10))));
    }

    [Fact]
    public void Quantidade_menor_ou_prazo_depois_da_previsao_gera_divergencia()
    {
        Assert.Equal(SituacaoOrdem.ConfirmadaComDivergencia, RegrasOrdem.AvaliarResposta(Ordem, Resposta(Item(1, 2), Item(2, 2))));
        Assert.Equal(SituacaoOrdem.ConfirmadaComDivergencia, RegrasOrdem.AvaliarResposta(Ordem, Resposta(Item(1, 3), Item(2, 0))));
        Assert.Equal(SituacaoOrdem.ConfirmadaComDivergencia, RegrasOrdem.AvaliarResposta(Ordem, Resposta(Item(1, 3), Item(2, 2, 11))));
    }

    [Fact]
    public void Recusa_vira_recusada()
    {
        Assert.Equal(SituacaoOrdem.RecusadaFornecedor, RegrasOrdem.AvaliarResposta(Ordem, new RespostaFornecedorInput(true, "Sem estoque", null)));
    }

    [Theory]
    [InlineData("faltando")]
    [InlineData("acima do pedido")]
    [InlineData("nada confirmado")]
    [InlineData("sem prazo")]
    public void Resposta_invalida_e_rejeitada(string caso)
    {
        var resposta = caso switch
        {
            "faltando" => Resposta(Item(1, 3)),
            "acima do pedido" => Resposta(Item(1, 4), Item(2, 2)),
            "nada confirmado" => Resposta(Item(1, 0), Item(2, 0)),
            _ => Resposta(new RespostaItemInput(1, 3, null, null, null), Item(2, 2))
        };

        Assert.Throws<RegraNegocioException>(() => RegrasOrdem.AvaliarResposta(Ordem, resposta));
    }
}
