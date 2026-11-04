using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Auth;
using Omniflow.Domain;

namespace Omniflow.Application.Auth.Commands;

public record EsqueciSenhaCommand(string Identificacao) : IRequest;

public class EsqueciSenhaCommandValidator : AbstractValidator<EsqueciSenhaCommand>
{
    public EsqueciSenhaCommandValidator() => RuleFor(x => x.Identificacao).NotEmpty().MaximumLength(150);
}

public class EsqueciSenhaCommandHandler(IAuthRepository repository, LinkSenha link) : IRequestHandler<EsqueciSenhaCommand>
{
    public async Task Handle(EsqueciSenhaCommand request, CancellationToken cancellationToken)
    {
        var usuario = await repository.ObterCredencialPorLoginOuEmailAsync(request.Identificacao.Trim());
        if (usuario is not null)
            await link.EnviarAsync(usuario.Id, usuario.Nome, usuario.Email, FinalidadeLinkSenha.Redefinir);
    }
}

public record ObterLinkSenhaQuery(string Token) : IRequest<TokenSenhaDto>;

public class ObterLinkSenhaQueryHandler(LinkSenha link) : IRequestHandler<ObterLinkSenhaQuery, TokenSenhaDto>
{
    public async Task<TokenSenhaDto> Handle(ObterLinkSenhaQuery request, CancellationToken cancellationToken)
    {
        var info = await link.ValidarAsync(request.Token);
        return new TokenSenhaDto(info.Nome.Split(' ')[0], info.Finalidade);
    }
}

public record DefinirSenhaCommand(string Token, string NovaSenha) : IRequest
{
    public string? Ip { get; init; }
}

public class DefinirSenhaCommandValidator : AbstractValidator<DefinirSenhaCommand>
{
    public DefinirSenhaCommandValidator()
    {
        RuleFor(x => x.Token).NotEmpty();
        RuleFor(x => x.NovaSenha).SenhaForte();
    }
}

public class DefinirSenhaCommandHandler(IAuthRepository repository, LinkSenha link) : IRequestHandler<DefinirSenhaCommand>
{
    public async Task Handle(DefinirSenhaCommand request, CancellationToken cancellationToken)
    {
        var info = await link.ValidarAsync(request.Token);

        if (!await repository.RedefinirSenhaAsync(info.Id, info.IdUsuario, SenhaHasher.Gerar(request.NovaSenha), request.Ip))
            throw new RegraNegocioException("Este link já foi usado. Peça um novo em \"Esqueci minha senha\".");
    }
}
