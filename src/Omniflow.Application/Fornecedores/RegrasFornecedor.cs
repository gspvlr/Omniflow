using FluentValidation;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Fornecedores;

namespace Omniflow.Application.Fornecedores;

public static class RegrasFornecedor
{
    public static FornecedorDadosInput Normalizar(FornecedorDadosInput dados) => dados with
    {
        RazaoSocial = Textos.Juntar(dados.RazaoSocial),
        NomeFantasia = Textos.Opcional(dados.NomeFantasia),
        Documento = Documentos.Digitos(dados.Documento),
        Email = Textos.Opcional(dados.Email)?.ToLowerInvariant(),
        Telefone = Textos.Opcional(Documentos.Digitos(dados.Telefone)),
        Contato = Textos.Opcional(dados.Contato)
    };
}

public class FornecedorDadosValidator : AbstractValidator<FornecedorDadosInput>
{
    public FornecedorDadosValidator()
    {
        RuleFor(x => x.RazaoSocial).Must(n => !string.IsNullOrWhiteSpace(n)).WithMessage("Informe a razão social.")
            .Must(n => Textos.Juntar(n).Length <= 150).WithMessage("Use no máximo 150 caracteres.");
        RuleFor(x => x.NomeFantasia).MaximumLength(150);
        RuleFor(x => x.Documento).Must(Documentos.DocumentoValido).WithMessage("CPF ou CNPJ inválido.");
        RuleFor(x => x.Email).EmailAddress().MaximumLength(150).When(x => !string.IsNullOrWhiteSpace(x.Email));
        RuleFor(x => x.Telefone).Must(TelefoneValido).WithMessage("Telefone com DDD: 10 ou 11 dígitos.");
        RuleFor(x => x.Contato).MaximumLength(100);
    }

    private static bool TelefoneValido(string? telefone)
    {
        var digitos = Documentos.Digitos(telefone);
        return digitos.Length == 0 || digitos.Length is 10 or 11;
    }
}
