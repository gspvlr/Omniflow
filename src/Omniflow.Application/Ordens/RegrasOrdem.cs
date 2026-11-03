using System.Buffers.Text;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Exceptions;
using Omniflow.Domain;

namespace Omniflow.Application.Ordens;

public static class RegrasOrdem
{
    private static readonly CultureInfo PtBr = new("pt-BR");

    public static (string Token, string Hash) GerarToken()
    {
        var token = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));
        return (token, HashToken(token));
    }

    public static string HashToken(string token) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    public static decimal CalcularTotal(OrdemDto ordem, OrdemDadosInput dados)
    {
        if (dados.ValorDesconto > ordem.ValorSubtotal)
            throw new RegraNegocioException("O desconto não pode ser maior que o subtotal da OC.");

        var total = ordem.ValorSubtotal - dados.ValorDesconto + dados.ValorFrete;
        if (total > ordem.ValorAprovado)
            throw new RegraNegocioException(
                $"O total da OC ({total.ToString("C", PtBr)}) passaria do valor aprovado ({ordem.ValorAprovado.ToString("C", PtBr)}). Isso exige nova aprovação.");

        return total;
    }

    public static char AvaliarResposta(OrdemDto ordem, RespostaFornecedorInput resposta)
    {
        if (resposta.Recusar)
            return SituacaoOrdem.RecusadaFornecedor;

        var itens = resposta.Itens ?? [];
        var informados = itens.Select(i => i.IdItem).ToList();
        if (informados.Count != informados.Distinct().Count() || !ordem.Itens.Select(i => i.Id).ToHashSet().SetEquals(informados))
            throw new RegraNegocioException("Responda cada item da ordem de compra uma única vez.");

        var pedidos = ordem.Itens.ToDictionary(i => i.Id);
        foreach (var item in itens)
        {
            if (item.QuantidadeConfirmada > pedidos[item.IdItem].Quantidade)
                throw new RegraNegocioException($"A quantidade confirmada de \"{pedidos[item.IdItem].Descricao}\" passa da quantidade pedida.");

            if (item.QuantidadeConfirmada > 0 && item.PrazoEntrega is null)
                throw new RegraNegocioException($"Informe o prazo de entrega de \"{pedidos[item.IdItem].Descricao}\".");
        }

        if (itens.All(i => i.QuantidadeConfirmada == 0))
            throw new RegraNegocioException("Nenhum item foi confirmado. Para não atender a ordem, use a opção recusar.");

        var divergente = itens.Any(i =>
            i.QuantidadeConfirmada < pedidos[i.IdItem].Quantidade
            || (ordem.PrevisaoEntrega is { } previsao && i.PrazoEntrega?.Date > previsao.Date));

        return divergente ? SituacaoOrdem.ConfirmadaComDivergencia : SituacaoOrdem.Confirmada;
    }
}
