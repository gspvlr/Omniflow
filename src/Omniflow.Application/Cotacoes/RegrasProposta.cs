using FluentValidation;
using Omniflow.Application.Dtos.Cotacoes;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Exceptions;

namespace Omniflow.Application.Cotacoes;

public static class RegrasProposta
{
    public static CotacaoCalculada Calcular(CotacaoDadosInput dados)
    {
        var itens = dados.Itens.Select(item => item.Disponivel
            ? new CotacaoItemCalculado(item.IdSolicitacaoItem, true, item.Quantidade, item.ValorUnitario, item.ValorDesconto,
                Math.Round(item.Quantidade * item.ValorUnitario, 2, MidpointRounding.AwayFromZero) - item.ValorDesconto,
                item.MarcaModelo, item.Observacao)
            : new CotacaoItemCalculado(item.IdSolicitacaoItem, false, 0, 0, 0, 0, item.MarcaModelo, item.Observacao))
            .ToList();

        var subtotal = itens.Sum(i => i.ValorTotal);
        return new CotacaoCalculada(dados, itens, subtotal, subtotal - dados.ValorDesconto + dados.ValorFrete);
    }

    public static decimal MarcarMenorValor(List<CotacaoDto> propostas)
    {
        foreach (var proposta in propostas)
            proposta.Completa = proposta.Itens.All(i => i.Disponivel);

        var comparaveis = propostas.Any(p => p.Completa) ? propostas.Where(p => p.Completa).ToList() : propostas;
        var referencia = comparaveis.Min(p => p.ValorTotal);

        foreach (var proposta in propostas)
            proposta.MenorValor = comparaveis.Contains(proposta) && proposta.ValorTotal == referencia;

        return referencia;
    }

    public static void Validar(SolicitacaoDto solicitacao, CotacaoCalculada proposta)
    {
        var esperados = solicitacao.Itens.Select(i => i.Id).ToHashSet();
        var informados = proposta.Itens.Select(i => i.IdSolicitacaoItem).ToList();

        if (informados.Count != informados.Distinct().Count())
            throw new RegraNegocioException("Há itens repetidos na proposta.");

        if (!esperados.SetEquals(informados))
            throw new RegraNegocioException("A proposta precisa responder todos os itens da solicitação (com preço ou como indisponível).");

        if (!proposta.Itens.Any(i => i.Disponivel))
            throw new RegraNegocioException("A proposta precisa ter ao menos um item disponível.");

        if (proposta.Dados.ValorDesconto > proposta.ValorSubtotal)
            throw new RegraNegocioException("O desconto não pode ser maior que o subtotal da proposta.");
    }
}

public class CotacaoDadosValidator : AbstractValidator<CotacaoDadosInput>
{
    public CotacaoDadosValidator()
    {
        RuleFor(x => x.IdFornecedor).GreaterThan(0);
        RuleFor(x => x.CondicaoPagamento).NotEmpty().WithMessage("Informe a condição de pagamento.").MaximumLength(60);
        RuleFor(x => x.FormaPagamento).NotEmpty().WithMessage("Informe a forma de pagamento.").MaximumLength(60);
        RuleFor(x => x.PrazoEntregaDias).NotNull().WithMessage("Informe o prazo de entrega em dias.").GreaterThanOrEqualTo(0);
        RuleFor(x => x.Validade).NotNull().WithMessage("Informe a validade da proposta.");
        RuleFor(x => x.Validade!.Value.Date).GreaterThanOrEqualTo(_ => DateTime.Today)
            .When(x => x.Validade.HasValue)
            .OverridePropertyName(nameof(CotacaoDadosInput.Validade))
            .WithMessage("A validade da proposta não pode estar no passado.");
        RuleFor(x => x.ValorFrete).GreaterThanOrEqualTo(0);
        RuleFor(x => x.ValorDesconto).GreaterThanOrEqualTo(0);
        RuleFor(x => x.Observacao).MaximumLength(2000);
        RuleFor(x => x.Itens).NotEmpty().WithMessage("Informe os itens da proposta.");
        RuleForEach(x => x.Itens).ChildRules(item =>
        {
            item.RuleFor(i => i.IdSolicitacaoItem).GreaterThan(0);
            item.RuleFor(i => i.MarcaModelo).MaximumLength(150);
            item.RuleFor(i => i.Observacao).MaximumLength(1000);
            item.When(i => i.Disponivel, () =>
            {
                item.RuleFor(i => i.Quantidade).GreaterThan(0);
                item.RuleFor(i => i.ValorUnitario).GreaterThan(0);
                item.RuleFor(i => i.ValorDesconto).GreaterThanOrEqualTo(0)
                    .LessThanOrEqualTo(i => i.Quantidade * i.ValorUnitario)
                    .WithMessage("O desconto do item não pode passar do valor do item.");
            });
        });
    }
}
