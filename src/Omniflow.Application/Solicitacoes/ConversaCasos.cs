using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Solicitacoes;

namespace Omniflow.Application.Solicitacoes;

public record ObterConversaQuery(long Id, long IdUsuario, long Depois) : IRequest<ConversaDto>;

public class ObterConversaQueryHandler(AcessoSolicitacao acesso, IConversasRepository repository) : IRequestHandler<ObterConversaQuery, ConversaDto>
{
    public async Task<ConversaDto> Handle(ObterConversaQuery request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        var mensagens = (await repository.ListarMensagensAsync(request.Id, request.Depois)).ToList();
        mensagens.ForEach(m => m.Minha = m.IdUsuario == request.IdUsuario);
        return new ConversaDto(await repository.ListarParticipantesAsync(request.Id), mensagens);
    }
}

public record EnviarMensagemCommand(long Id, string Texto) : IRequest<long>
{
    public long IdUsuario { get; init; }
}

public class EnviarMensagemCommandValidator : AbstractValidator<EnviarMensagemCommand>
{
    public EnviarMensagemCommandValidator() =>
        RuleFor(x => x.Texto).Must(t => !string.IsNullOrWhiteSpace(t)).WithMessage("Escreva a mensagem.").MaximumLength(2000);
}

public class EnviarMensagemCommandHandler(AcessoSolicitacao acesso, IConversasRepository repository) : IRequestHandler<EnviarMensagemCommand, long>
{
    public async Task<long> Handle(EnviarMensagemCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        return await repository.EnviarAsync(request.Id, request.IdUsuario, request.Texto.Trim());
    }
}

public record MarcarLidasCommand(long Id, long IdUsuario, long AteId) : IRequest;

public class MarcarLidasCommandHandler(AcessoSolicitacao acesso, IConversasRepository repository) : IRequestHandler<MarcarLidasCommand>
{
    public async Task Handle(MarcarLidasCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        await repository.MarcarLidasAsync(request.Id, request.IdUsuario, request.AteId);
    }
}

public record ListarNaoLidasQuery(long IdUsuario) : IRequest<IEnumerable<NaoLidasDto>>;

public class ListarNaoLidasQueryHandler(IConversasRepository repository) : IRequestHandler<ListarNaoLidasQuery, IEnumerable<NaoLidasDto>>
{
    public Task<IEnumerable<NaoLidasDto>> Handle(ListarNaoLidasQuery request, CancellationToken cancellationToken) =>
        repository.ContarNaoLidasAsync(request.IdUsuario);
}
