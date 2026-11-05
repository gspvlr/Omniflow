using FluentValidation;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Filiais;

namespace Omniflow.Application.Filiais;

public static class RegrasFilial
{
    public static FilialDadosInput Normalizar(FilialDadosInput dados) => dados with
    {
        Nome = Textos.Juntar(dados.Nome),
        RazaoSocial = Textos.Juntar(dados.RazaoSocial),
        Cnpj = Documentos.Digitos(dados.Cnpj),
        EmailNf = Textos.Opcional(dados.EmailNf)?.ToLowerInvariant(),
        Endereco = Textos.Opcional(dados.Endereco)
    };
}

public class FilialDadosValidator : AbstractValidator<FilialDadosInput>
{
    public FilialDadosValidator()
    {
        RuleFor(x => x.Nome).Must(n => !string.IsNullOrWhiteSpace(n)).WithMessage("Informe o nome.")
            .Must(n => Textos.Juntar(n).Length <= 100).WithMessage("Use no máximo 100 caracteres.");
        RuleFor(x => x.RazaoSocial).Must(n => !string.IsNullOrWhiteSpace(n)).WithMessage("Informe a razão social.")
            .Must(n => Textos.Juntar(n).Length <= 150).WithMessage("Use no máximo 150 caracteres.");
        RuleFor(x => x.Cnpj).Must(Documentos.CnpjValido).WithMessage("CNPJ inválido.");
        RuleFor(x => x.EmailNf).EmailAddress().MaximumLength(150).When(x => !string.IsNullOrWhiteSpace(x.EmailNf));
        RuleFor(x => x.Endereco).MaximumLength(250);
    }
}
