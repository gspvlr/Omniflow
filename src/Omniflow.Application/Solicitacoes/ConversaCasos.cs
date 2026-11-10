using FluentValidation;
using MediatR;
using Omniflow.Application.Exceptions;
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
        var mencoes = (await repository.ListarMencoesAsync(request.Id, request.Depois)).ToLookup(m => m.IdMensagem, m => m.IdUsuario);
        mensagens.ForEach(m =>
        {
            m.Minha = m.IdUsuario == request.IdUsuario;
            m.Mencionados = mencoes[m.Id].ToList();
        });
        return new ConversaDto(await repository.ListarParticipantesAsync(request.Id), mensagens, await repository.ListarReacoesAsync(request.Id));
    }
}

public record EnviarMensagemCommand(long Id, string Texto) : IRequest<long>
{
    public long IdUsuario { get; init; }
    public IReadOnlyCollection<long> Mencionados { get; init; } = [];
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
        return await repository.EnviarAsync(request.Id, request.IdUsuario, request.Texto.Trim(), request.Mencionados.Where(id => id != request.IdUsuario).Distinct().ToList());
    }
}

public record ReagirMensagemCommand(long Id, long IdMensagem, long IdUsuario, string Emoji) : IRequest;

public class ReagirMensagemCommandValidator : AbstractValidator<ReagirMensagemCommand>
{
    public ReagirMensagemCommandValidator() =>
        RuleFor(x => x.Emoji).NotEmpty().MaximumLength(16).Must(e => e is not null && !e.Any(char.IsLetterOrDigit)).WithMessage("Reação inválida.");
}

public class ReagirMensagemCommandHandler(AcessoSolicitacao acesso, IConversasRepository repository) : IRequestHandler<ReagirMensagemCommand>
{
    public async Task Handle(ReagirMensagemCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        if (!await repository.ReagirAsync(request.Id, request.IdMensagem, request.IdUsuario, request.Emoji))
            throw new NaoEncontradoException("Mensagem não encontrada nesta conversa.");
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
