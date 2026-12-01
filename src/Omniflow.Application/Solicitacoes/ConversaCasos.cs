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
    public AnexoDto? Anexo { get; init; }
}

public class EnviarMensagemCommandValidator : AbstractValidator<EnviarMensagemCommand>
{
    public EnviarMensagemCommandValidator()
    {
        RuleFor(x => x.Texto).Must((comando, t) => comando.Anexo is not null || !string.IsNullOrWhiteSpace(t)).WithMessage("Escreva a mensagem.").MaximumLength(2000);
        When(x => x.Anexo is not null, () =>
        {
            RuleFor(x => x.Anexo!.Nome).NotEmpty().MaximumLength(200)
                .Must(nome => AnexosConversa.TipoDe(nome) is not null).WithMessage("Esse tipo de arquivo não pode ser anexado.");
            RuleFor(x => x.Anexo!.Conteudo.Length).GreaterThan(0).WithMessage("O arquivo está vazio.")
                .LessThanOrEqualTo(AnexosConversa.TamanhoMaximo).WithMessage("O anexo pode ter até 20 MB.");
        });
    }
}

public class EnviarMensagemCommandHandler(AcessoSolicitacao acesso, IConversasRepository repository) : IRequestHandler<EnviarMensagemCommand, long>
{
    public async Task<long> Handle(EnviarMensagemCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        if (request.Anexo is not null) request.Anexo.Tipo = AnexosConversa.TipoDe(request.Anexo.Nome)!;
        return await repository.EnviarAsync(request.Id, request.IdUsuario, request.Texto.Trim(), request.Mencionados.Where(id => id != request.IdUsuario).Distinct().ToList(), request.Anexo);
    }
}

public static class AnexosConversa
{
    public const int TamanhoMaximo = 20 * 1024 * 1024;

    private static readonly Dictionary<string, string> Tipos = new(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp", [".gif"] = "image/gif",
        [".mp4"] = "video/mp4", [".webm"] = "video/webm", [".mov"] = "video/quicktime",
        [".pdf"] = "application/pdf", [".txt"] = "text/plain", [".csv"] = "text/csv", [".xml"] = "application/xml", [".zip"] = "application/zip",
        [".doc"] = "application/msword", [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".xls"] = "application/vnd.ms-excel", [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".ppt"] = "application/vnd.ms-powerpoint", [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    };

    public static string? TipoDe(string? nome) => Tipos.GetValueOrDefault(Path.GetExtension(nome ?? ""));
}

public record ObterAnexoQuery(long Id, long IdMensagem, long IdUsuario) : IRequest<AnexoDto>;

public class ObterAnexoQueryHandler(AcessoSolicitacao acesso, IConversasRepository repository) : IRequestHandler<ObterAnexoQuery, AnexoDto>
{
    public async Task<AnexoDto> Handle(ObterAnexoQuery request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        return await repository.ObterAnexoAsync(request.Id, request.IdMensagem) ?? throw new NaoEncontradoException("Anexo não encontrado nesta conversa.");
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
