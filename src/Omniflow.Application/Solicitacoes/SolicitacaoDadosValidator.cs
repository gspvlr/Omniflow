using FluentValidation;
using Omniflow.Application.Dtos.Solicitacoes;

namespace Omniflow.Application.Solicitacoes;

public class SolicitacaoDadosValidator : AbstractValidator<SolicitacaoDadosInput>
{
    private static readonly string[] Prioridades = ["BAIXA", "NORMAL", "ALTA", "URGENTE"];

    public SolicitacaoDadosValidator()
    {
        RuleFor(x => x.Titulo).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Justificativa).MaximumLength(2000);
        RuleFor(x => x.IdDepartamento).GreaterThan(0);
        RuleFor(x => x.IdFilial).GreaterThan(0);
        RuleFor(x => x.CentroCusto).MaximumLength(60);
        RuleFor(x => x.Prioridade).Must(Prioridades.Contains).WithMessage("Prioridade deve ser BAIXA, NORMAL, ALTA ou URGENTE.");
        RuleFor(x => x.DataNecessidade.Date).GreaterThanOrEqualTo(_ => DateTime.Today)
            .OverridePropertyName(nameof(SolicitacaoDadosInput.DataNecessidade))
            .WithMessage("A data de necessidade não pode estar no passado.");
        RuleFor(x => x.Itens).NotEmpty().WithMessage("Informe ao menos um item.");
        RuleForEach(x => x.Itens).ChildRules(item =>
        {
            item.RuleFor(i => i.Descricao).NotEmpty().MaximumLength(250);
            item.RuleFor(i => i.Especificacao).MaximumLength(2000);
            item.RuleFor(i => i.Quantidade).GreaterThan(0);
            item.RuleFor(i => i.Unidade).NotEmpty().MaximumLength(10);
        });
    }
}
