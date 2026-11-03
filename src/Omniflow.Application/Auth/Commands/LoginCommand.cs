using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Interfaces.Auth;

namespace Omniflow.Application.Auth.Commands;

public record LoginCommand(string Login, string Senha) : IRequest<UsuarioAutenticadoDto?>;

public class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    public LoginCommandValidator()
    {
        RuleFor(x => x.Login).NotEmpty().MaximumLength(60);
        RuleFor(x => x.Senha).NotEmpty().MaximumLength(200);
    }
}

public class LoginCommandHandler(IAuthRepository repository) : IRequestHandler<LoginCommand, UsuarioAutenticadoDto?>
{
    public async Task<UsuarioAutenticadoDto?> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var usuario = await repository.ObterCredencialPorLoginAsync(request.Login.Trim());
        if (usuario is null || !SenhaHasher.Verificar(request.Senha, usuario.SenhaHash))
            return null;

        await repository.RegistrarAcessoAsync(usuario.Id);
        return new UsuarioAutenticadoDto(usuario.Id, usuario.Nome, usuario.TrocarSenha);
    }
}
