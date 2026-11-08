using FluentValidation;
using MediatR;
using Omniflow.Application.Interfaces.Preferencias;

namespace Omniflow.Application.Preferencias;

public static class RegrasPreferencia
{
    public static IRuleBuilderOptions<T, string> ChaveDePreferencia<T>(this IRuleBuilder<T, string> regra) =>
        regra.Matches("^[a-z0-9._-]{1,100}$")
            .WithMessage("Use de 1 a 100 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado.");
}

public record ObterPreferenciaQuery(long IdUsuario, string Chave) : IRequest<string?>;

public class ObterPreferenciaQueryValidator : AbstractValidator<ObterPreferenciaQuery>
{
    public ObterPreferenciaQueryValidator() => RuleFor(x => x.Chave).ChaveDePreferencia();
}

public class ObterPreferenciaQueryHandler(IPreferenciasRepository repository) : IRequestHandler<ObterPreferenciaQuery, string?>
{
    public Task<string?> Handle(ObterPreferenciaQuery request, CancellationToken cancellationToken) =>
        repository.ObterAsync(request.IdUsuario, request.Chave);
}

public record SalvarPreferenciaCommand(long IdUsuario, string Chave, string? Valor) : IRequest;

public class SalvarPreferenciaCommandValidator : AbstractValidator<SalvarPreferenciaCommand>
{
    public SalvarPreferenciaCommandValidator()
    {
        RuleFor(x => x.Chave).ChaveDePreferencia();
        RuleFor(x => x.Valor).MaximumLength(20_000);
    }
}

public class SalvarPreferenciaCommandHandler(IPreferenciasRepository repository) : IRequestHandler<SalvarPreferenciaCommand>
{
    public Task Handle(SalvarPreferenciaCommand request, CancellationToken cancellationToken) =>
        string.IsNullOrEmpty(request.Valor)
            ? repository.RemoverAsync(request.IdUsuario, request.Chave)
            : repository.SalvarAsync(request.IdUsuario, request.Chave, request.Valor);
}
