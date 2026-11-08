using System.Buffers.Text;
using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Perfil;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Perfil;

namespace Omniflow.Application.Perfil;

public record ObterPerfilQuery(long IdUsuario) : IRequest<PerfilDto>;

public class ObterPerfilQueryHandler(IPerfilRepository repository) : IRequestHandler<ObterPerfilQuery, PerfilDto>
{
    public async Task<PerfilDto> Handle(ObterPerfilQuery request, CancellationToken cancellationToken) =>
        await repository.ObterAsync(request.IdUsuario) ?? throw new NaoEncontradoException("Usuário não encontrado.");
}

public record AlterarContatoCommand(string? Telefone, string? Celular) : IRequest
{
    public long IdUsuario { get; init; }
}

public class AlterarContatoCommandValidator : AbstractValidator<AlterarContatoCommand>
{
    public AlterarContatoCommandValidator()
    {
        RuleFor(x => x.Telefone).Must(Documentos.TelefoneValido).WithMessage("Telefone com DDD: 10 ou 11 dígitos.");
        RuleFor(x => x.Celular).Must(Documentos.TelefoneValido).WithMessage("Celular com DDD: 10 ou 11 dígitos.");
    }
}

public class AlterarContatoCommandHandler(IPerfilRepository repository) : IRequestHandler<AlterarContatoCommand>
{
    public async Task Handle(AlterarContatoCommand request, CancellationToken cancellationToken)
    {
        var telefone = Textos.Opcional(Documentos.Digitos(request.Telefone));
        var celular = Textos.Opcional(Documentos.Digitos(request.Celular));

        if (!await repository.AlterarContatoAsync(request.IdUsuario, telefone, celular))
            throw new NaoEncontradoException("Usuário não encontrado.");
    }
}

public record AlterarFotoCommand(string? Foto) : IRequest
{
    public long IdUsuario { get; init; }
}

public class AlterarFotoCommandValidator : AbstractValidator<AlterarFotoCommand>
{
    private static readonly string[] Formatos = ["data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,"];

    public AlterarFotoCommandValidator() =>
        RuleFor(x => x.Foto)
            .MaximumLength(400_000).WithMessage("A foto passou do tamanho permitido. Use uma imagem menor.")
            .Must(ImagemValida).WithMessage("Envie uma imagem JPEG, PNG ou WebP.");

    private static bool ImagemValida(string? foto) =>
        string.IsNullOrEmpty(foto)
        || Formatos.FirstOrDefault(f => foto.StartsWith(f, StringComparison.Ordinal)) is { } formato
            && foto.Length > formato.Length
            && Base64.IsValid(foto.AsSpan(formato.Length));
}

public class AlterarFotoCommandHandler(IPerfilRepository repository) : IRequestHandler<AlterarFotoCommand>
{
    public async Task Handle(AlterarFotoCommand request, CancellationToken cancellationToken)
    {
        if (!await repository.AlterarFotoAsync(request.IdUsuario, string.IsNullOrEmpty(request.Foto) ? null : request.Foto))
            throw new NaoEncontradoException("Usuário não encontrado.");
    }
}
