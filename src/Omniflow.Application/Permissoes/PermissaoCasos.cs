using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Permissoes;
using Omniflow.Application.Dtos.Usuarios;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Permissoes;
using Omniflow.Application.Interfaces.Usuarios;
using Omniflow.Application.Usuarios;
using Omniflow.Domain;

namespace Omniflow.Application.Permissoes;

public class AplicadorPermissoes(AcessoUsuarios acesso, IUsuariosRepository usuarios, IPermissoesRepository repository)
{
    public async Task AplicarAsync(long idEditor, long idAlvo, Func<PermissoesUsuarioDto, PermissoesUsuarioDto> mudar)
    {
        if (idAlvo == idEditor)
            throw new RegraNegocioException("Você não pode alterar as próprias permissões. Peça a outro administrador.");

        var alvo = await usuarios.ObterAsync(idAlvo) ?? throw new NaoEncontradoException("Usuário não encontrado.");
        await acesso.GarantirPodeGerenciarAsync(idEditor, alvo);

        var atuais = await repository.ObterAsync(idAlvo);
        var novas = mudar(atuais);
        var modulos = novas.Modulos.Distinct().ToList();
        var funcoes = novas.Funcoes.Distinct().ToList();
        await acesso.GarantirPodeConcederAsync(idEditor, modulos);

        var ganhou = modulos.Except(atuais.Modulos).Count() + funcoes.Except(atuais.Funcoes).Count();
        var perdeu = atuais.Modulos.Except(modulos).Count() + atuais.Funcoes.Except(funcoes).Count();
        if (ganhou == 0 && perdeu == 0)
            return;

        await repository.SalvarAsync(idAlvo, new PermissoesUsuarioDto(modulos, funcoes),
            $"{alvo.Nome}: {ganhou} {(ganhou == 1 ? "acesso liberado" : "acessos liberados")}, {perdeu} {(perdeu == 1 ? "retirado" : "retirados")}", idEditor);
    }
}

public record ObterCatalogoPermissoesQuery(long IdUsuario) : IRequest<CatalogoPermissoesDto>;

public class ObterCatalogoPermissoesQueryHandler(AcessoUsuarios acesso, IPermissoesRepository repository, IGeralRepository geral)
    : IRequestHandler<ObterCatalogoPermissoesQuery, CatalogoPermissoesDto>
{
    public async Task<CatalogoPermissoesDto> Handle(ObterCatalogoPermissoesQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        return new CatalogoPermissoesDto(
            await repository.ListarModulosAsync(),
            await repository.ListarFuncoesAsync(),
            await geral.ListarFiliaisDoModuloAsync(request.IdUsuario, Modulos.Usuarios),
            await geral.IdsFiliaisDoModuloAsync(request.IdUsuario, Modulos.Usuarios));
    }
}

public record ObterPermissoesUsuarioQuery(long Id, long IdUsuario) : IRequest<PermissoesUsuarioDto>;

public class ObterPermissoesUsuarioQueryHandler(AcessoUsuarios acesso, IPermissoesRepository repository, IUsuariosRepository usuarios)
    : IRequestHandler<ObterPermissoesUsuarioQuery, PermissoesUsuarioDto>
{
    public async Task<PermissoesUsuarioDto> Handle(ObterPermissoesUsuarioQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        var alvo = await usuarios.ObterAsync(request.Id) ?? throw new NaoEncontradoException("Usuário não encontrado.");
        await acesso.GarantirPodeVerAsync(request.IdUsuario, alvo);
        return await repository.ObterAsync(request.Id);
    }
}

public record ListarFuncoesDeTodosQuery(long IdUsuario) : IRequest<IEnumerable<FuncaoUsuarioDto>>;

public class ListarFuncoesDeTodosQueryHandler(AcessoUsuarios acesso, IPermissoesRepository repository)
    : IRequestHandler<ListarFuncoesDeTodosQuery, IEnumerable<FuncaoUsuarioDto>>
{
    public async Task<IEnumerable<FuncaoUsuarioDto>> Handle(ListarFuncoesDeTodosQuery request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        return await repository.ListarFuncoesDeTodosAsync();
    }
}

public record SalvarPermissoesCommand(long Id, PermissoesUsuarioDto Permissoes) : IRequest
{
    public long IdUsuario { get; init; }
}

public class SalvarPermissoesCommandValidator : AbstractValidator<SalvarPermissoesCommand>
{
    public SalvarPermissoesCommandValidator() => RuleFor(x => x.Permissoes).NotNull();
}

public class SalvarPermissoesCommandHandler(AcessoUsuarios acesso, AplicadorPermissoes aplicador) : IRequestHandler<SalvarPermissoesCommand>
{
    public async Task Handle(SalvarPermissoesCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        await aplicador.AplicarAsync(request.IdUsuario, request.Id, _ => request.Permissoes);
    }
}

public record CopiarPermissoesCommand(CopiarPermissoesInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class CopiarPermissoesCommandValidator : AbstractValidator<CopiarPermissoesCommand>
{
    public CopiarPermissoesCommandValidator()
    {
        RuleFor(x => x.Dados.IdOrigem).GreaterThan(0).WithMessage("Escolha de quem copiar.");
        RuleFor(x => x.Dados.Destinos).NotEmpty().WithMessage("Escolha para quem copiar.");
    }
}

public class CopiarPermissoesCommandHandler(AcessoUsuarios acesso, AplicadorPermissoes aplicador, IPermissoesRepository repository, IUsuariosRepository usuarios)
    : IRequestHandler<CopiarPermissoesCommand>
{
    public async Task Handle(CopiarPermissoesCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        if (await usuarios.ObterAsync(request.Dados.IdOrigem) is null)
            throw new NaoEncontradoException("Usuário de origem não encontrado.");
        if (request.Dados.Destinos.Contains(request.Dados.IdOrigem))
            throw new RegraNegocioException("A origem não pode estar entre os destinos.");

        var origem = await repository.ObterAsync(request.Dados.IdOrigem);
        foreach (var destino in request.Dados.Destinos.Distinct())
            await aplicador.AplicarAsync(request.IdUsuario, destino, atuais => request.Dados.Somar
                ? new PermissoesUsuarioDto([.. atuais.Modulos.Union(origem.Modulos)], [.. atuais.Funcoes.Union(origem.Funcoes)])
                : origem);
    }
}

public record PermissoesEmMassaCommand(PermissoesEmMassaInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class PermissoesEmMassaCommandValidator : AbstractValidator<PermissoesEmMassaCommand>
{
    public PermissoesEmMassaCommandValidator()
    {
        RuleFor(x => x.Dados.Usuarios).NotEmpty().WithMessage("Escolha ao menos um usuário.");
        RuleFor(x => x.Dados).Must(d => d.Funcoes.Count > 0 || (d.Modulos.Count > 0 && d.Filiais.Count > 0))
            .WithMessage("Escolha telas e filiais, ou funções.");
    }
}

public class PermissoesEmMassaCommandHandler(AcessoUsuarios acesso, AplicadorPermissoes aplicador) : IRequestHandler<PermissoesEmMassaCommand>
{
    public async Task Handle(PermissoesEmMassaCommand request, CancellationToken cancellationToken)
    {
        await acesso.GarantirAsync(request.IdUsuario);
        var d = request.Dados;
        var pares = d.Modulos.SelectMany(m => d.Filiais.Select(f => new PermissaoInput(f, m))).ToList();
        foreach (var usuario in d.Usuarios.Distinct())
            await aplicador.AplicarAsync(request.IdUsuario, usuario, atuais => d.Liberar
                ? new PermissoesUsuarioDto([.. atuais.Modulos.Union(pares)], [.. atuais.Funcoes.Union(d.Funcoes)])
                : new PermissoesUsuarioDto([.. atuais.Modulos.Except(pares)], [.. atuais.Funcoes.Except(d.Funcoes)]));
    }
}
