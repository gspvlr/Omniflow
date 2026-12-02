using FluentValidation;
using MediatR;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Dtos.Cotacoes;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Application.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Cotacoes.Commands;

public record AssumirSolicitacaoCommand(long Id, long IdUsuario) : IRequest;

public class AssumirSolicitacaoCommandHandler(AcessoSolicitacao acesso, ISolicitacoesRepository repository)
    : IRequestHandler<AssumirSolicitacaoCommand>
{
    public async Task Handle(AssumirSolicitacaoCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterDoCompradorAsync(request.Id, request.IdUsuario, SituacaoSolicitacao.AguardandoCotacao);

        if (!await repository.AssumirAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("Outro comprador assumiu esta solicitação antes de você.");
    }
}

public record DevolverSolicitacaoCommand(long Id, string Motivo) : IRequest
{
    public long IdUsuario { get; init; }
}

public class DevolverSolicitacaoCommandValidator : AbstractValidator<DevolverSolicitacaoCommand>
{
    public DevolverSolicitacaoCommandValidator() => RuleFor(x => x.Motivo).NotEmpty().MaximumLength(1000);
}

public class DevolverSolicitacaoCommandHandler(AcessoSolicitacao acesso, ISolicitacoesRepository repository, IGeralRepository geral)
    : IRequestHandler<DevolverSolicitacaoCommand>
{
    public async Task Handle(DevolverSolicitacaoCommand request, CancellationToken cancellationToken)
    {
        if (!await geral.PossuiFuncaoAsync(request.IdUsuario, Funcoes.DevolverFila))
            throw new AcessoNegadoException("Você não tem a função \"Devolver à fila\". Peça a liberação em Permissões.");

        await acesso.ObterDoCompradorAsync(request.Id, request.IdUsuario, SituacaoSolicitacao.EmCotacao);

        if (!await repository.DevolverAsync(request.Id, request.Motivo.Trim(), request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}

public record RedistribuirCotacoesCommand(List<long> Ids, long IdComprador) : IRequest
{
    public long IdUsuario { get; init; }
}

public class RedistribuirCotacoesCommandValidator : AbstractValidator<RedistribuirCotacoesCommand>
{
    public RedistribuirCotacoesCommandValidator()
    {
        RuleFor(x => x.Ids).NotEmpty().WithMessage("Escolha ao menos uma solicitação.")
            .Must(ids => ids is null || ids.Count <= 100).WithMessage("Redistribua até 100 solicitações por vez.");
        RuleFor(x => x.IdComprador).GreaterThan(0).WithMessage("Escolha o comprador que vai receber.");
    }
}

public class RedistribuirCotacoesCommandHandler(ISolicitacoesRepository repository, IGeralRepository geral, IAprovacoesRepository aprovacoes)
    : IRequestHandler<RedistribuirCotacoesCommand>
{
    public async Task Handle(RedistribuirCotacoesCommand request, CancellationToken cancellationToken)
    {
        if (!await geral.PossuiFuncaoAsync(request.IdUsuario, Funcoes.Redistribuir))
            throw new AcessoNegadoException("Você não tem a função \"Redistribuir cotações\". Peça a liberação em Permissões.");

        foreach (var id in request.Ids.Distinct())
        {
            var s = await repository.ObterAsync(id) ?? throw new NaoEncontradoException("Solicitação não encontrada.");
            var numero = $"SC-{s.Numero:000000}";

            if (s.Situacao != SituacaoSolicitacao.AguardandoCotacao && s.Situacao != SituacaoSolicitacao.EmCotacao)
                throw new RegraNegocioException($"{numero} não está na fila nem em cotação.");

            if (!await geral.PossuiModuloAsync(request.IdUsuario, s.IdFilial, Modulos.Cotacoes))
                throw new AcessoNegadoException($"Você não compra na filial de {numero}.");

            if (s.IdComprador is long atual && atual != request.IdUsuario && !await aprovacoes.EhSuperiorAsync(request.IdUsuario, atual))
                throw new AcessoNegadoException($"{numero} está com {s.Comprador}. Só ele ou um superior dele pode redistribuir.");

            if (!await geral.PossuiModuloAsync(request.IdComprador, s.IdFilial, Modulos.Cotacoes))
                throw new RegraNegocioException($"Quem vai receber não compra na filial de {numero}.");

            if (s.IdComprador == request.IdComprador)
                continue;

            if (!await repository.RedistribuirAsync(id, s.Situacao, s.IdComprador, request.IdComprador, request.IdUsuario))
                throw new RegraNegocioException($"{numero} mudou de situação. Atualize a tela.");
        }
    }
}

public record ListarCompradoresQuery(long IdUsuario) : IRequest<IEnumerable<CompradorDto>>;

public class ListarCompradoresQueryHandler(IGeralRepository geral) : IRequestHandler<ListarCompradoresQuery, IEnumerable<CompradorDto>>
{
    public Task<IEnumerable<CompradorDto>> Handle(ListarCompradoresQuery request, CancellationToken cancellationToken) =>
        geral.ListarCompradoresAsync(request.IdUsuario);
}

public record EnviarPropostasCommand(long Id, long IdUsuario) : IRequest;

public class EnviarPropostasCommandHandler(AcessoSolicitacao acesso, ISolicitacoesRepository repository, ICotacoesRepository cotacoes)
    : IRequestHandler<EnviarPropostasCommand>
{
    public async Task Handle(EnviarPropostasCommand request, CancellationToken cancellationToken)
    {
        await acesso.ObterDoCompradorAsync(request.Id, request.IdUsuario, SituacaoSolicitacao.EmCotacao);

        if ((await cotacoes.ListarDaSolicitacaoAsync(request.Id)).Count == 0)
            throw new RegraNegocioException("Inclua ao menos uma proposta antes de enviar ao solicitante.");

        if (!await repository.EnviarPropostasAsync(request.Id, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
