using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Auth;

namespace Omniflow.Application.Auth.Commands;

public record LoginCommand(string Login, string Senha) : IRequest<UsuarioAutenticadoDto?>
{
    public string Ip { get; init; } = "";
}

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
    public const int TentativasAntesDoBloqueio = 5;
    public static readonly TimeSpan Bloqueio = TimeSpan.FromMinutes(15);
    private static readonly string HashFicticio = SenhaHasher.Gerar(Guid.NewGuid().ToString());

    public async Task<UsuarioAutenticadoDto?> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var usuario = await repository.ObterCredencialPorLoginAsync(request.Login.Trim());
        if (usuario is null)
        {
            SenhaHasher.Verificar(request.Senha, HashFicticio);
            return null;
        }

        if (await repository.BloqueadoAteAsync(usuario.Id, request.Ip) is { } ate)
            throw new RegraNegocioException(
                $"Muitas tentativas com senha errada. Tente de novo em {Math.Max(1, (int)Math.Ceiling((ate - DateTime.UtcNow).TotalMinutes))} min ou use \"Esqueci minha senha\".");

        if (!SenhaHasher.Verificar(request.Senha, usuario.SenhaHash))
        {
            await repository.RegistrarFalhaAsync(usuario.Id, request.Ip, TentativasAntesDoBloqueio, Bloqueio);
            return null;
        }

        await repository.RegistrarAcessoAsync(usuario.Id, request.Ip);
        return new UsuarioAutenticadoDto(usuario.Id, usuario.Nome, usuario.TrocarSenha, usuario.Carimbo);
    }
}
