using MediatR;
using Omniflow.Application.Dtos.Notificacoes;
using Omniflow.Application.Interfaces.Notificacoes;

namespace Omniflow.Application.Notificacoes;

public record ListarNotificacoesQuery(long IdUsuario) : IRequest<IEnumerable<NotificacaoDto>>;

public class ListarNotificacoesQueryHandler(INotificacoesRepository repository) : IRequestHandler<ListarNotificacoesQuery, IEnumerable<NotificacaoDto>>
{
    public Task<IEnumerable<NotificacaoDto>> Handle(ListarNotificacoesQuery request, CancellationToken cancellationToken) => repository.ListarAsync(request.IdUsuario, 200);
}

public record MarcarNotificacaoLidaCommand(long IdUsuario, long? Id) : IRequest;

public class MarcarNotificacaoLidaCommandHandler(INotificacoesRepository repository) : IRequestHandler<MarcarNotificacaoLidaCommand>
{
    public Task Handle(MarcarNotificacaoLidaCommand request, CancellationToken cancellationToken) =>
        request.Id is long id ? repository.MarcarLidaAsync(request.IdUsuario, id) : repository.MarcarTodasLidasAsync(request.IdUsuario);
}
