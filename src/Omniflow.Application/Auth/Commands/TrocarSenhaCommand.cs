using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Auth;

namespace Omniflow.Application.Auth.Commands;

public record TrocarSenhaCommand(string SenhaAtual, string NovaSenha) : IRequest<UsuarioAutenticadoDto>
{
    public long IdUsuario { get; init; }
    public string Ip { get; init; } = "";
}

public class TrocarSenhaCommandValidator : AbstractValidator<TrocarSenhaCommand>
{
    public TrocarSenhaCommandValidator()
    {
        RuleFor(x => x.SenhaAtual).NotEmpty();
        RuleFor(x => x.NovaSenha).SenhaForte()
            .NotEqual(x => x.SenhaAtual).WithMessage("A nova senha precisa ser diferente da atual.");
    }
}

public class TrocarSenhaCommandHandler(IAuthRepository repository) : IRequestHandler<TrocarSenhaCommand, UsuarioAutenticadoDto>
{
    public async Task<UsuarioAutenticadoDto> Handle(TrocarSenhaCommand request, CancellationToken cancellationToken)
    {
        var usuario = await repository.ObterCredencialPorIdAsync(request.IdUsuario)
            ?? throw new NaoEncontradoException("Usuário não encontrado.");

        if (await repository.BloqueadoAteAsync(request.IdUsuario, request.Ip) is not null)
            throw new RegraNegocioException("Muitas tentativas com senha incorreta. Aguarde antes de tentar novamente.");

        if (!SenhaHasher.Verificar(request.SenhaAtual, usuario.SenhaHash))
        {
            await repository.RegistrarFalhaAsync(request.IdUsuario, request.Ip, LoginCommandHandler.TentativasAntesDoBloqueio, LoginCommandHandler.Bloqueio);
            throw new RegraNegocioException("Senha atual incorreta.");
        }

        var carimbo = await repository.AlterarSenhaAsync(request.IdUsuario, SenhaHasher.Gerar(request.NovaSenha));
        return new UsuarioAutenticadoDto(usuario.Id, usuario.Nome, false, carimbo);
    }
}
