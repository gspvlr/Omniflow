using FluentValidation;
using Omniflow.Application.Dtos.Alcadas;
using Omniflow.Application.Exceptions;

namespace Omniflow.Application.Alcadas;

public static class RegrasAlcada
{
    public const decimal ValorMaximo = 9_999_999_999_999.99m;
    public const int MaximoPorLote = 200;

    public static IRuleBuilderOptions<T, decimal> ValorDeAlcada<T>(this IRuleBuilder<T, decimal> regra) =>
        regra.GreaterThan(0).WithMessage("Informe um valor maior que zero.")
            .LessThanOrEqualTo(ValorMaximo).WithMessage("Valor grande demais.")
            .Must(v => decimal.Round(v, 2) == v).WithMessage("Use no máximo 2 casas decimais.");

    public static void GarantirReferencias(AlcadaReferenciasDto referencias)
    {
        if (!referencias.UsuarioAtivo)
            throw new RegraNegocioException("Usuário não encontrado ou inativo.");
        if (!referencias.DepartamentoAtivo)
            throw new RegraNegocioException("Departamento não encontrado ou inativo.");
        if (!referencias.FilialAtiva)
            throw new RegraNegocioException("Filial não encontrada ou inativa.");
    }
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

public class AlcadaLoteValidator : AbstractValidator<AlcadaLoteInput>
{
    public AlcadaLoteValidator()
    {
        RuleFor(x => x.IdUsuario).GreaterThan(0).WithMessage("Selecione o usuário.");
        RuleFor(x => x.Departamentos).NotEmpty().WithMessage("Selecione ao menos um departamento.")
            .Must((dados, _) => Combinacoes(dados) <= RegrasAlcada.MaximoPorLote)
            .WithMessage($"Escolha no máximo {RegrasAlcada.MaximoPorLote} combinações de departamento e filial por vez.");
        RuleForEach(x => x.Departamentos).GreaterThan(0).WithMessage("Departamento inválido.");
        RuleFor(x => x.Filiais).NotEmpty().WithMessage("Selecione ao menos uma filial.");
        RuleForEach(x => x.Filiais).GreaterThan(0).WithMessage("Filial inválida.");
        RuleFor(x => x.Valor).ValorDeAlcada();
    }

    private static int Combinacoes(AlcadaLoteInput dados) =>
        (dados.Departamentos?.Distinct().Count() ?? 0) * (dados.Filiais?.Distinct().Count() ?? 0);
}
