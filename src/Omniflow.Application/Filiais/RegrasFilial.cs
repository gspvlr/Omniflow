using FluentValidation;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Filiais;

namespace Omniflow.Application.Filiais;

public static class RegrasFilial
{
    public static FilialDadosInput Normalizar(FilialDadosInput dados)
    {
        var normalizados = dados with
        {
            Nome = Textos.Juntar(dados.Nome),
            RazaoSocial = Textos.Juntar(dados.RazaoSocial),
            Cnpj = Documentos.Digitos(dados.Cnpj),
            EmailNf = Textos.Opcional(dados.EmailNf)?.ToLowerInvariant(),
            Endereco = Textos.Opcional(dados.Endereco),
            InscricaoEstadual = Textos.Opcional(dados.InscricaoEstadual)?.ToUpperInvariant(),
            Telefone = Textos.Opcional(Documentos.Digitos(dados.Telefone)),
            Cep = Textos.Opcional(Documentos.Digitos(dados.Cep)),
            Logradouro = Textos.Opcional(dados.Logradouro),
            Numero = Textos.Opcional(dados.Numero),
            Complemento = Textos.Opcional(dados.Complemento),
            Bairro = Textos.Opcional(dados.Bairro),
            Cidade = Textos.Opcional(dados.Cidade),
            Uf = Textos.Opcional(dados.Uf)?.ToUpperInvariant(),
            InstrucoesEntrega = string.IsNullOrWhiteSpace(dados.InstrucoesEntrega) ? null : dados.InstrucoesEntrega.Trim()
        };

        return normalizados.Logradouro is { } logradouro
            ? normalizados with
            {
                Endereco = Enderecos.Compor(logradouro, normalizados.Numero, normalizados.Complemento, normalizados.Bairro,
                    normalizados.Cidade, normalizados.Uf, normalizados.Cep)
            }
            : normalizados;
    }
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
        RuleFor(x => RegrasFilial.Normalizar(x).Endereco).MaximumLength(250)
            .OverridePropertyName(nameof(FilialDadosInput.Endereco))
            .WithMessage("O endereço completo passa de 250 caracteres.");
        RuleFor(x => x.InscricaoEstadual).MaximumLength(20);
        RuleFor(x => x.Telefone).Must(Documentos.TelefoneValido).WithMessage("Telefone com DDD: 10 ou 11 dígitos.");
        RuleFor(x => x.Cep).Must(Enderecos.CepValido).WithMessage("CEP com 8 dígitos.");
        RuleFor(x => x.Logradouro).MaximumLength(150);
        RuleFor(x => x.Numero).MaximumLength(10);
        RuleFor(x => x.Complemento).MaximumLength(60);
        RuleFor(x => x.Bairro).MaximumLength(80);
        RuleFor(x => x.Cidade).MaximumLength(80);
        RuleFor(x => x.Uf).Must(Enderecos.UfValida).WithMessage("UF inválida.");
        RuleFor(x => x.InstrucoesEntrega).MaximumLength(250);
        RuleFor(x => x.OrcamentoMensal).GreaterThanOrEqualTo(0).WithMessage("O orçamento mensal não pode ser negativo.");
    }
}
