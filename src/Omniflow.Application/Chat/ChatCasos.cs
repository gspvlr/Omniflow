using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Chat;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Chat;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Solicitacoes;

namespace Omniflow.Application.Chat;

public static class AcessoChat
{
    public static async Task GarantirAsync(IChatRepository repository, long idChat, long idUsuario)
    {
        if (!await repository.EhParticipanteAsync(idChat, idUsuario))
            throw new NaoEncontradoException("Conversa não encontrada.");
    }
}

public record ListarChatsQuery(long IdUsuario) : IRequest<IEnumerable<ChatResumoDto>>;

public class ListarChatsQueryHandler(IChatRepository repository) : IRequestHandler<ListarChatsQuery, IEnumerable<ChatResumoDto>>
{
    public Task<IEnumerable<ChatResumoDto>> Handle(ListarChatsQuery request, CancellationToken cancellationToken) =>
        repository.ListarAsync(request.IdUsuario);
}

public record CriarChatCommand(long IdUsuario, IReadOnlyCollection<long> Participantes, string? Nome) : IRequest<long>;

public class CriarChatCommandValidator : AbstractValidator<CriarChatCommand>
{
    public CriarChatCommandValidator()
    {
        RuleFor(x => x.Participantes).NotEmpty().WithMessage("Escolha com quem conversar.");
        RuleFor(x => x.Participantes.Count).LessThanOrEqualTo(100).WithMessage("Um grupo pode ter até 100 pessoas.");
        RuleFor(x => x.Nome).MaximumLength(80);
    }
}

public class CriarChatCommandHandler(IChatRepository repository) : IRequestHandler<CriarChatCommand, long>
{
    public async Task<long> Handle(CriarChatCommand request, CancellationToken cancellationToken)
    {
        var outros = request.Participantes.Where(id => id != request.IdUsuario).Distinct().ToList();
        if (outros.Count == 0)
            throw new RegraNegocioException("Escolha ao menos uma pessoa além de você.");
        if (await repository.ContarUsuariosAtivosAsync(outros) != outros.Count)
            throw new RegraNegocioException("Há pessoas inativas ou inexistentes na conversa.");

        var nome = request.Nome?.Trim();
        if (string.IsNullOrEmpty(nome))
        {
            if (outros.Count > 1)
                throw new RegraNegocioException("Dê um nome ao grupo.");
            return await repository.ObterDiretaAsync(request.IdUsuario, outros[0])
                ?? await repository.CriarAsync('D', null, request.IdUsuario, [request.IdUsuario, outros[0]]);
        }
        return await repository.CriarAsync('G', nome, request.IdUsuario, [request.IdUsuario, .. outros]);
    }
}

public record ObterChatQuery(long IdChat, long IdUsuario, long Depois) : IRequest<ConversaDto>;

public class ObterChatQueryHandler(IChatRepository repository) : IRequestHandler<ObterChatQuery, ConversaDto>
{
    public async Task<ConversaDto> Handle(ObterChatQuery request, CancellationToken cancellationToken)
    {
        await AcessoChat.GarantirAsync(repository, request.IdChat, request.IdUsuario);
        var mensagens = (await repository.ListarMensagensAsync(request.IdChat, request.Depois)).ToList();
        var mencoes = (await repository.ListarMencoesAsync(request.IdChat, request.Depois)).ToLookup(m => m.IdMensagem, m => m.IdUsuario);
        mensagens.ForEach(m =>
        {
            m.Minha = m.IdUsuario == request.IdUsuario;
            m.Mencionados = mencoes[m.Id].ToList();
        });
        return new ConversaDto(await repository.ListarParticipantesAsync(request.IdChat), mensagens, await repository.ListarReacoesAsync(request.IdChat));
    }
}

public record EnviarChatCommand(long IdChat, string Texto) : IRequest<long>
{
    public long IdUsuario { get; init; }
    public IReadOnlyCollection<long> Mencionados { get; init; } = [];
    public AnexoDto? Anexo { get; init; }
}

public class EnviarChatCommandValidator : AbstractValidator<EnviarChatCommand>
{
    public EnviarChatCommandValidator()
    {
        RuleFor(x => x.Texto).Must((comando, t) => comando.Anexo is not null || !string.IsNullOrWhiteSpace(t)).WithMessage("Escreva a mensagem.").MaximumLength(2000);
        When(x => x.Anexo is not null, () =>
        {
            RuleFor(x => x.Anexo!.Nome).NotEmpty().MaximumLength(200)
                .Must(nome => AnexosConversa.TipoDe(nome) is not null).WithMessage("Esse tipo de arquivo não pode ser anexado.");
            RuleFor(x => x.Anexo!.Conteudo.Length).GreaterThan(0).WithMessage("O arquivo está vazio.")
                .LessThanOrEqualTo(AnexosConversa.TamanhoMaximo).WithMessage("O anexo pode ter até 20 MB.");
            RuleFor(x => x.Anexo!).Must(a => a.Conteudo.Length == 0 || AnexosConversa.ConteudoCombina(a.Nome, a.Conteudo))
                .WithMessage("O conteúdo do arquivo não corresponde à extensão informada.");
        });
    }
}

public class EnviarChatCommandHandler(IChatRepository repository, IGeralRepository geral) : IRequestHandler<EnviarChatCommand, long>
{
    public async Task<long> Handle(EnviarChatCommand request, CancellationToken cancellationToken)
    {
        await AcessoChat.GarantirAsync(repository, request.IdChat, request.IdUsuario);
        if (request.Anexo is not null)
        {
            await AnexosConversa.GarantirCotaAsync(geral, request.IdUsuario, request.Anexo.Conteudo.Length);
            request.Anexo.Tipo = AnexosConversa.TipoDe(request.Anexo.Nome)!;
        }
        return await repository.EnviarAsync(request.IdChat, request.IdUsuario, request.Texto.Trim(), request.Mencionados.Where(id => id != request.IdUsuario).Distinct().ToList(), request.Anexo);
    }
}

public record ObterChatAnexoQuery(long IdChat, long IdMensagem, long IdUsuario) : IRequest<AnexoDto>;

public class ObterChatAnexoQueryHandler(IChatRepository repository) : IRequestHandler<ObterChatAnexoQuery, AnexoDto>
{
    public async Task<AnexoDto> Handle(ObterChatAnexoQuery request, CancellationToken cancellationToken)
    {
        await AcessoChat.GarantirAsync(repository, request.IdChat, request.IdUsuario);
        return await repository.ObterAnexoAsync(request.IdChat, request.IdMensagem) ?? throw new NaoEncontradoException("Anexo não encontrado nesta conversa.");
    }
}

public record ReagirChatCommand(long IdChat, long IdMensagem, long IdUsuario, string Emoji) : IRequest;

public class ReagirChatCommandValidator : AbstractValidator<ReagirChatCommand>
{
    public ReagirChatCommandValidator() =>
        RuleFor(x => x.Emoji).NotEmpty().MaximumLength(16).Must(e => e is not null && !e.Any(char.IsLetterOrDigit)).WithMessage("Reação inválida.");
}

public class ReagirChatCommandHandler(IChatRepository repository) : IRequestHandler<ReagirChatCommand>
{
    public async Task Handle(ReagirChatCommand request, CancellationToken cancellationToken)
    {
        await AcessoChat.GarantirAsync(repository, request.IdChat, request.IdUsuario);
        if (!await repository.ReagirAsync(request.IdChat, request.IdMensagem, request.IdUsuario, request.Emoji))
            throw new NaoEncontradoException("Mensagem não encontrada nesta conversa.");
    }
}

public record MarcarChatLidasCommand(long IdChat, long IdUsuario, long AteId) : IRequest;

public class MarcarChatLidasCommandHandler(IChatRepository repository) : IRequestHandler<MarcarChatLidasCommand>
{
    public async Task Handle(MarcarChatLidasCommand request, CancellationToken cancellationToken)
    {
        await AcessoChat.GarantirAsync(repository, request.IdChat, request.IdUsuario);
        await repository.MarcarLidasAsync(request.IdChat, request.IdUsuario, request.AteId);
    }
}
