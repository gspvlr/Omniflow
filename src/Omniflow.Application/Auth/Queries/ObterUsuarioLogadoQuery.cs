using MediatR;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Auth;

namespace Omniflow.Application.Auth.Queries;

public record ObterUsuarioLogadoQuery(long IdUsuario) : IRequest<UsuarioLogadoDto>;

public class ObterUsuarioLogadoQueryHandler(IAuthRepository repository) : IRequestHandler<ObterUsuarioLogadoQuery, UsuarioLogadoDto>
{
    public async Task<UsuarioLogadoDto> Handle(ObterUsuarioLogadoQuery request, CancellationToken cancellationToken) =>
        await repository.ObterUsuarioLogadoAsync(request.IdUsuario)
            ?? throw new NaoEncontradoException("Usuário não encontrado.");
}
