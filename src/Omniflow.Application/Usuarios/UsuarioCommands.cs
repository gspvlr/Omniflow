using System.Security.Cryptography;
using FluentValidation;
using MediatR;
using Omniflow.Application.Auth;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Usuarios;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Usuarios;
using Omniflow.Domain;

namespace Omniflow.Application.Usuarios;

public record CriarUsuarioCommand(UsuarioDadosInput Dados) : IRequest<UsuarioCriadoDto>
{
    public long IdUsuario { get; init; }
}

public class CriarUsuarioCommandValidator : AbstractValidator<CriarUsuarioCommand>
{
    public CriarUsuarioCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new UsuarioDadosValidator());
}

public class CriarUsuarioCommandHandler(AcessoUsuarios acesso, IUsuariosRepository repository, LinkSenha link)
    : IRequestHandler<CriarUsuarioCommand, UsuarioCriadoDto>
{
    public async Task<UsuarioCriadoDto> Handle(CriarUsuarioCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        var dados = RegrasUsuario.Normalizar(request.Dados);
        await acesso.GarantirPodeConcederAsync(request.IdUsuario, dados.Permissoes);

        if (dados.IdGestor == request.IdUsuario || dados.IdSupervisor == request.IdUsuario)
            throw new RegraNegocioException("Você não pode se definir como gestor ou supervisor de outro usuário. Peça a outro administrador.");

        if (await repository.CampoEmConflitoAsync(null, dados.Cpf, dados.Email, dados.Login) is { } campo)
            throw new RegraNegocioException($"Já existe um usuário com este {campo}.");

        var senhaInutilizavel = SenhaHasher.Gerar(Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)));
        var id = await repository.CriarAsync(dados, senhaInutilizavel, request.IdUsuario);
        var enviado = await link.EnviarAsync(id, dados.Nome.Split(' ')[0], dados.Email, FinalidadeLinkSenha.Definir);
        return new UsuarioCriadoDto(id, enviado);
    }
}

public record EditarUsuarioCommand(long Id, UsuarioDadosInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EditarUsuarioCommandValidator : AbstractValidator<EditarUsuarioCommand>
{
    public EditarUsuarioCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new UsuarioDadosValidator());
}

public class EditarUsuarioCommandHandler(AcessoUsuarios acesso, IUsuariosRepository repository, IEmailService email, ConfiguracaoApp app)
    : IRequestHandler<EditarUsuarioCommand>
{
    public async Task Handle(EditarUsuarioCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        var dados = RegrasUsuario.Normalizar(request.Dados);
        var alvo = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Usuário não encontrado.");
        await acesso.GarantirPodeGerenciarAsync(request.IdUsuario, alvo);
        AcessoUsuarios.GarantirSemAutoPromocao(request.IdUsuario, alvo, dados);
        if (alvo.Id != request.IdUsuario)
        {
            await acesso.GarantirPodeConcederAsync(request.IdUsuario, dados.Permissoes);
            if ((dados.IdGestor == request.IdUsuario && alvo.IdGestor != request.IdUsuario)
                || (dados.IdSupervisor == request.IdUsuario && alvo.IdSupervisor != request.IdUsuario))
                throw new RegraNegocioException("Você não pode se definir como gestor ou supervisor de outro usuário. Peça a outro administrador.");
        }

        if (dados.IdGestor == request.Id || dados.IdSupervisor == request.Id)
            throw new RegraNegocioException("O usuário não pode ser gestor ou supervisor de si mesmo.");

        if (dados.IdGestor is { } gestor && await repository.CriariaCicloAsync(request.Id, gestor))
            throw new RegraNegocioException("Esse gestor está abaixo deste usuário na hierarquia. Isso criaria um ciclo.");

        if (await repository.CampoEmConflitoAsync(request.Id, dados.Cpf, dados.Email, dados.Login) is { } campo)
            throw new RegraNegocioException($"Já existe um usuário com este {campo}.");

        var trocouEmail = !string.Equals(alvo.Email, dados.Email, StringComparison.OrdinalIgnoreCase);
        if (!await repository.EditarAsync(request.Id, dados, request.IdUsuario, trocouEmail))
            throw new NaoEncontradoException("Usuário não encontrado.");

        if (trocouEmail)
        {
            var html = ModeloEmail.Montar(
                $"Olá, {alvo.Nome.Split(' ')[0]}.",
                "O e-mail cadastrado na sua conta do Omniflow foi alterado e suas sessões abertas foram encerradas.",
                "Acessar Omniflow",
                app.UrlFront.TrimEnd('/'),
                "Se você não solicitou esta alteração, avise imediatamente um administrador.");
            try
            {
                await email.EnviarAsync(alvo.Email, "Seu e-mail foi alterado · Omniflow", html);
            }
            catch (Exception)
            {
            }
        }
    }
}

public record AlterarSituacaoUsuarioCommand(long Id, bool Ativo, long IdUsuario) : IRequest;

public class AlterarSituacaoUsuarioCommandHandler(AcessoUsuarios acesso, IUsuariosRepository repository)
    : IRequestHandler<AlterarSituacaoUsuarioCommand>
{
    public async Task Handle(AlterarSituacaoUsuarioCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);

        if (!request.Ativo && request.Id == request.IdUsuario)
            throw new RegraNegocioException("Você não pode inativar o próprio usuário.");

        var alvo = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Usuário não encontrado.");
        await acesso.GarantirPodeGerenciarAsync(request.IdUsuario, alvo);

        if (!await repository.AlterarSituacaoAsync(request.Id, request.Ativo, request.IdUsuario))
            throw new RegraNegocioException(request.Ativo ? "O usuário já está ativo." : "O usuário já está inativo.");
    }
}

public record ReenviarConviteCommand(long Id, long IdUsuario) : IRequest<ConviteDto>;

public class ReenviarConviteCommandHandler(AcessoUsuarios acesso, IUsuariosRepository repository, LinkSenha link)
    : IRequestHandler<ReenviarConviteCommand, ConviteDto>
{
    public async Task<ConviteDto> Handle(ReenviarConviteCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        var usuario = await repository.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Usuário não encontrado.");
        await acesso.GarantirPodeGerenciarAsync(request.IdUsuario, usuario);

        if (!usuario.Ativo)
            throw new RegraNegocioException("Ative o usuário antes de enviar o acesso.");

        var finalidade = usuario.UltimoAcesso is null ? FinalidadeLinkSenha.Definir : FinalidadeLinkSenha.Redefinir;
        return new ConviteDto(await link.EnviarAsync(usuario.Id, usuario.Nome.Split(' ')[0], usuario.Email, finalidade));
    }
}
