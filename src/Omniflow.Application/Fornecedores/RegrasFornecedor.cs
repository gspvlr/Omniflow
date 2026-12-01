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
        Contato = Textos.Opcional(dados.Contato),
        InscricaoEstadual = Textos.Opcional(dados.InscricaoEstadual)?.ToUpperInvariant(),
        Cep = Textos.Opcional(Documentos.Digitos(dados.Cep)),
        Logradouro = Textos.Opcional(dados.Logradouro),
        Numero = Textos.Opcional(dados.Numero),
        Complemento = Textos.Opcional(dados.Complemento),
        Bairro = Textos.Opcional(dados.Bairro),
        Cidade = Textos.Opcional(dados.Cidade),
        Uf = Textos.Opcional(dados.Uf)?.ToUpperInvariant(),
        Categoria = Textos.Opcional(dados.Categoria),
        CondicaoPagamento = Textos.Opcional(dados.CondicaoPagamento),
        Observacoes = string.IsNullOrWhiteSpace(dados.Observacoes) ? null : dados.Observacoes.Trim()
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
        RuleFor(x => x.Telefone).Must(Documentos.TelefoneValido).WithMessage("Telefone com DDD: 10 ou 11 dígitos.");
        RuleFor(x => x.Contato).MaximumLength(100);
        RuleFor(x => x.InscricaoEstadual).MaximumLength(20);
        RuleFor(x => x.Cep).Must(Enderecos.CepValido).WithMessage("CEP com 8 dígitos.");
        RuleFor(x => x.Logradouro).MaximumLength(150);
        RuleFor(x => x.Numero).MaximumLength(10);
        RuleFor(x => x.Complemento).MaximumLength(60);
        RuleFor(x => x.Bairro).MaximumLength(80);
        RuleFor(x => x.Cidade).MaximumLength(80);
        RuleFor(x => x.Uf).Must(Enderecos.UfValida).WithMessage("UF inválida.");
        RuleFor(x => x.Categoria).MaximumLength(60);
        RuleFor(x => x.CondicaoPagamento).MaximumLength(60);
        RuleFor(x => x.PrazoEntregaDias).InclusiveBetween(0, 365).WithMessage("Prazo de entrega entre 0 e 365 dias.");
        RuleFor(x => x.Observacoes).MaximumLength(500);
    }
}
