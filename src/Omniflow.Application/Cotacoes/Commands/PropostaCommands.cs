using FluentValidation;
using MediatR;
using Omniflow.Application.Dtos.Cotacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Application.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Cotacoes.Commands;

public record CriarCotacaoCommand(long IdSolicitacao, CotacaoDadosInput Dados) : IRequest<CotacaoCriadaDto>
{
    public long IdUsuario { get; init; }
}

public class CriarCotacaoCommandValidator : AbstractValidator<CriarCotacaoCommand>
{
    public CriarCotacaoCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new CotacaoDadosValidator());
}

public class CriarCotacaoCommandHandler(AcessoSolicitacao acesso, ICotacoesRepository repository)
    : IRequestHandler<CriarCotacaoCommand, CotacaoCriadaDto>
{
    public async Task<CotacaoCriadaDto> Handle(CriarCotacaoCommand request, CancellationToken cancellationToken)
    {
        var solicitacao = await acesso.ObterDoCompradorAsync(request.IdSolicitacao, request.IdUsuario, SituacaoSolicitacao.EmCotacao);

        if (!await repository.FornecedorAtivoAsync(request.Dados.IdFornecedor))
            throw new RegraNegocioException("Fornecedor inexistente ou inativo.");

        if (await repository.ObterIdPorFornecedorAsync(request.IdSolicitacao, request.Dados.IdFornecedor) is not null)
            throw new RegraNegocioException("Já existe uma proposta deste fornecedor. Edite a proposta existente.");

        var proposta = RegrasProposta.Calcular(request.Dados);
        RegrasProposta.Validar(solicitacao, proposta);

        var id = await repository.CriarAsync(request.IdSolicitacao, proposta, request.IdUsuario)
            ?? throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");

        return new CotacaoCriadaDto(id, proposta.ValorTotal);
    }
}

public record EditarCotacaoCommand(long IdCotacao, CotacaoDadosInput Dados) : IRequest<CotacaoCriadaDto>
{
    public long IdUsuario { get; init; }
}

public class EditarCotacaoCommandValidator : AbstractValidator<EditarCotacaoCommand>
{
    public EditarCotacaoCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new CotacaoDadosValidator());
}

public class EditarCotacaoCommandHandler(AcessoSolicitacao acesso, ICotacoesRepository repository)
    : IRequestHandler<EditarCotacaoCommand, CotacaoCriadaDto>
{
    public async Task<CotacaoCriadaDto> Handle(EditarCotacaoCommand request, CancellationToken cancellationToken)
    {
        var cotacao = await repository.ObterAsync(request.IdCotacao)
            ?? throw new NaoEncontradoException("Proposta não encontrada.");

        var solicitacao = await acesso.ObterDoCompradorAsync(cotacao.IdSolicitacao, request.IdUsuario, SituacaoSolicitacao.EmCotacao);

        if (!await repository.FornecedorAtivoAsync(request.Dados.IdFornecedor))
            throw new RegraNegocioException("Fornecedor inexistente ou inativo.");

        var existente = await repository.ObterIdPorFornecedorAsync(cotacao.IdSolicitacao, request.Dados.IdFornecedor);
        if (existente is not null && existente != request.IdCotacao)
            throw new RegraNegocioException("Já existe uma proposta deste fornecedor nesta solicitação.");

        var proposta = RegrasProposta.Calcular(request.Dados);
        RegrasProposta.Validar(solicitacao, proposta);

        if (!await repository.EditarAsync(request.IdCotacao, cotacao.IdSolicitacao, proposta, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");

        return new CotacaoCriadaDto(request.IdCotacao, proposta.ValorTotal);
    }
}

public record ExcluirCotacaoCommand(long IdCotacao, long IdUsuario) : IRequest;

public class ExcluirCotacaoCommandHandler(AcessoSolicitacao acesso, ICotacoesRepository repository)
    : IRequestHandler<ExcluirCotacaoCommand>
{
    public async Task Handle(ExcluirCotacaoCommand request, CancellationToken cancellationToken)
    {
        var cotacao = await repository.ObterAsync(request.IdCotacao)
            ?? throw new NaoEncontradoException("Proposta não encontrada.");

        await acesso.ObterDoCompradorAsync(cotacao.IdSolicitacao, request.IdUsuario, SituacaoSolicitacao.EmCotacao);

        if (!await repository.ExcluirAsync(request.IdCotacao, cotacao.IdSolicitacao, request.IdUsuario))
            throw new RegraNegocioException("A solicitação mudou de situação. Atualize a tela.");
    }
}
