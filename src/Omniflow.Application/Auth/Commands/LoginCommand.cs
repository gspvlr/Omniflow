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

        if (await repository.BloqueadoAteAsync(usuario.Id, request.Ip) is not null)
        {
            SenhaHasher.Verificar(request.Senha, HashFicticio);
            return null;
        }

        if (!SenhaHasher.Verificar(request.Senha, usuario.SenhaHash))
        {
            await repository.RegistrarFalhaAsync(usuario.Id, request.Ip, TentativasAntesDoBloqueio, Bloqueio);
            return null;
        }

        if (SenhaHasher.PrecisaAtualizar(usuario.SenhaHash))
            await repository.AtualizarHashSenhaAsync(usuario.Id, SenhaHasher.Gerar(request.Senha));

        await repository.RegistrarAcessoAsync(usuario.Id, request.Ip);
        return new UsuarioAutenticadoDto(usuario.Id, usuario.Nome, usuario.TrocarSenha, usuario.Carimbo);
    }
}

public record SairCommand(long IdUsuario) : IRequest;

public class SairCommandHandler(IAuthRepository repository) : IRequestHandler<SairCommand>
{
    public Task Handle(SairCommand request, CancellationToken cancellationToken) =>
        repository.EncerrarSessaoAsync(request.IdUsuario);
}
