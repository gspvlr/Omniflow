using System.Text;
using FluentValidation;
using MediatR;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Interfaces.Geral;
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
            RuleFor(x => x.Anexo!).Must(a => a.Conteudo.Length == 0 || AnexosConversa.ConteudoCombina(a.Nome, a.Conteudo))
                .WithMessage("O conteúdo do arquivo não corresponde à extensão informada.");
        });
    }
}

public class EnviarMensagemCommandHandler(AcessoSolicitacao acesso, IConversasRepository repository, IGeralRepository geral) : IRequestHandler<EnviarMensagemCommand, long>
{
    public async Task<long> Handle(EnviarMensagemCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterVisivelAsync(request.Id, request.IdUsuario);
        if (request.Anexo is not null)
        {
            await AnexosConversa.GarantirCotaAsync(geral, request.IdUsuario, request.Anexo.Conteudo.Length);
            request.Anexo.Tipo = AnexosConversa.TipoDe(request.Anexo.Nome)!;
        }
        return await repository.EnviarAsync(request.Id, request.IdUsuario, request.Texto.Trim(), request.Mencionados.Where(id => id != request.IdUsuario).Distinct().ToList(), request.Anexo);
    }
}

public static class AnexosConversa
{
    public const int TamanhoMaximo = 20 * 1024 * 1024;
    public const long CotaDiariaUsuario = 100L * 1024 * 1024;
    public const long CotaTotal = 2L * 1024 * 1024 * 1024;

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

    public static async Task GarantirCotaAsync(IGeralRepository geral, long idUsuario, int tamanho)
    {
        var (usuarioHoje, total) = await geral.UsoAnexosAsync(idUsuario);
        if (usuarioHoje + tamanho > CotaDiariaUsuario)
            throw new RegraNegocioException("Você atingiu o limite diário de envio de anexos.");
        if (total + tamanho > CotaTotal)
            throw new RegraNegocioException("Limite total de armazenamento de anexos atingido.");
    }

    public static bool ConteudoCombina(string? nome, byte[] dados)
    {
        var ext = Path.GetExtension(nome ?? "").ToLowerInvariant();
        return ext switch
        {
            ".jpg" or ".jpeg" => ComecaCom(dados, 0xFF, 0xD8, 0xFF),
            ".png" => ComecaCom(dados, 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A),
            ".gif" => ComecaCom(dados, 0x47, 0x49, 0x46, 0x38),
            ".webp" => dados.Length >= 12 && ComecaCom(dados, 0x52, 0x49, 0x46, 0x46) && dados[8] == 0x57 && dados[9] == 0x45 && dados[10] == 0x42 && dados[11] == 0x50,
            ".pdf" => ComecaCom(dados, 0x25, 0x50, 0x44, 0x46, 0x2D),
            ".zip" or ".docx" or ".xlsx" or ".pptx" => ComecaCom(dados, 0x50, 0x4B, 0x03, 0x04) || ComecaCom(dados, 0x50, 0x4B, 0x05, 0x06) || ComecaCom(dados, 0x50, 0x4B, 0x07, 0x08),
            ".doc" or ".xls" or ".ppt" => ComecaCom(dados, 0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1),
            ".mp4" => dados.Length >= 8 && dados[4] == 0x66 && dados[5] == 0x74 && dados[6] == 0x79 && dados[7] == 0x70,
            ".mov" => dados.Length >= 8 && (
                (dados[4] == 0x66 && dados[5] == 0x74 && dados[6] == 0x79 && dados[7] == 0x70) ||
                (dados[4] == 0x6D && dados[5] == 0x6F && dados[6] == 0x6F && dados[7] == 0x76) ||
                (dados[4] == 0x6D && dados[5] == 0x64 && dados[6] == 0x61 && dados[7] == 0x74) ||
                (dados[4] == 0x77 && dados[5] == 0x69 && dados[6] == 0x64 && dados[7] == 0x65) ||
                (dados[4] == 0x66 && dados[5] == 0x72 && dados[6] == 0x65 && dados[7] == 0x65)),
            ".webm" => ComecaCom(dados, 0x1A, 0x45, 0xDF, 0xA3),
            ".txt" or ".csv" => !dados.Contains((byte)0),
            ".xml" => !dados.Contains((byte)0) && Encoding.UTF8.GetString(dados, 0, Math.Min(dados.Length, 64)).TrimStart('\uFEFF', ' ', '\t', '\r', '\n').StartsWith('<'),
            _ => false
        };
    }

    private static bool ComecaCom(byte[] dados, params byte[] assinatura) =>
        dados.Length >= assinatura.Length && dados.AsSpan(0, assinatura.Length).SequenceEqual(assinatura);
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
