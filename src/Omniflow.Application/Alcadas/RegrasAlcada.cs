using FluentValidation;
using Omniflow.Application.Dtos.Alcadas;

namespace Omniflow.Application.Alcadas;

public static class RegrasAlcada
{
    public const decimal ValorMaximo = 9_999_999_999_999.99m;

    public static IRuleBuilderOptions<T, decimal> ValorDeAlcada<T>(this IRuleBuilder<T, decimal> regra) =>
        regra.GreaterThan(0).WithMessage("Informe um valor maior que zero.")
            .LessThanOrEqualTo(ValorMaximo).WithMessage("Valor grande demais.")
            .Must(v => decimal.Round(v, 2) == v).WithMessage("Use no máximo 2 casas decimais.");
}

public class AlcadaDadosValidator : AbstractValidator<AlcadaDadosInput>
{
    public AlcadaDadosValidator()
    {
        RuleFor(x => x.IdUsuario).GreaterThan(0).WithMessage("Selecione o usuário.");
        RuleFor(x => x.IdDepartamento).GreaterThan(0).WithMessage("Selecione o departamento.");
        RuleFor(x => x.IdFilial).GreaterThan(0).WithMessage("Selecione a filial.");
        RuleFor(x => x.Valor).ValorDeAlcada();
    }
}

public class AlcadaValorValidator : AbstractValidator<AlcadaValorInput>
{
    public AlcadaValorValidator() => RuleFor(x => x.Valor).ValorDeAlcada();
}
