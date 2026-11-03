using FluentValidation;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Usuarios;

namespace Omniflow.Application.Usuarios;

public static class RegrasUsuario
{
    public static UsuarioDadosInput Normalizar(UsuarioDadosInput dados) => dados with
    {
        Nome = string.Join(' ', dados.Nome.Split(' ', StringSplitOptions.RemoveEmptyEntries)),
        Cpf = Documentos.Digitos(dados.Cpf),
        Email = dados.Email.Trim().ToLowerInvariant(),
        Login = dados.Login.Trim().ToLowerInvariant(),
        Matricula = Vazio(dados.Matricula),
        Telefone = Vazio(Documentos.Digitos(dados.Telefone)),
        Celular = Vazio(Documentos.Digitos(dados.Celular)),
        Cargo = Vazio(dados.Cargo),
        Permissoes = dados.Permissoes.Distinct().ToList()
    };

    private static string? Vazio(string? valor) => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
}

public class UsuarioDadosValidator : AbstractValidator<UsuarioDadosInput>
{
    public UsuarioDadosValidator()
    {
        RuleFor(x => x.Nome).NotEmpty().MaximumLength(150)
            .Must(n => n is not null && n.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries).Length >= 2)
            .WithMessage("Informe nome e sobrenome.");
        RuleFor(x => x.Cpf).Must(Documentos.CpfValido).WithMessage("CPF inválido.");
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(150);
        RuleFor(x => x.Login).NotEmpty().Matches("^[A-Za-z0-9._-]{3,60}$")
            .WithMessage("Use de 3 a 60 caracteres: letras, números, ponto, hífen ou sublinhado.");
        RuleFor(x => x.Matricula).MaximumLength(20);
        RuleFor(x => x.Cargo).MaximumLength(80);
        RuleFor(x => x.Telefone).Must(TelefoneValido).WithMessage("Telefone com DDD: 10 ou 11 dígitos.");
        RuleFor(x => x.Celular).Must(TelefoneValido).WithMessage("Celular com DDD: 10 ou 11 dígitos.");
        RuleFor(x => x.DataAdmissao!.Value.Date).LessThanOrEqualTo(_ => DateTime.Today.AddDays(60))
            .When(x => x.DataAdmissao.HasValue)
            .OverridePropertyName(nameof(UsuarioDadosInput.DataAdmissao))
            .WithMessage("A data de admissão está longe demais no futuro.");
        RuleFor(x => x.IdDepartamento).GreaterThan(0).WithMessage("Selecione o departamento.");
        RuleFor(x => x.IdFilial).GreaterThan(0).WithMessage("Selecione a filial.");
        RuleFor(x => x.Permissoes).NotNull();
    }

    private static bool TelefoneValido(string? telefone)
    {
        var digitos = Documentos.Digitos(telefone);
        return digitos.Length == 0 || digitos.Length is 10 or 11;
    }
}
