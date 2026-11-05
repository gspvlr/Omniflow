using FluentValidation;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Departamentos;

namespace Omniflow.Application.Departamentos;

public static class RegrasDepartamento
{
    public static DepartamentoDadosInput Normalizar(DepartamentoDadosInput dados) => dados with
    {
        Nome = Textos.Juntar(dados.Nome)
    };
}

public class DepartamentoDadosValidator : AbstractValidator<DepartamentoDadosInput>
{
    public DepartamentoDadosValidator() =>
        RuleFor(x => x.Nome).Must(n => !string.IsNullOrWhiteSpace(n)).WithMessage("Informe o nome.")
            .Must(n => Textos.Juntar(n).Length <= 100).WithMessage("Use no máximo 100 caracteres.");
}
