using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Application.Ordens;
using Omniflow.Domain;

namespace Omniflow.Application.Fornecedor;

internal static class LinkFornecedor
{
    public static async Task<LinkFornecedorInfo> ValidarAsync(IOrdensRepository repository, string token)
    {
        var link = await repository.ObterLinkAsync(Seguranca.HashToken(token))
            ?? throw new NaoEncontradoException("Link inválido.");

        if (link.Revogado)
            throw new NaoEncontradoException("Este link foi substituído por um mais recente. Use o último e-mail recebido.");

        if (link.ExpiraEm <= DateTime.UtcNow)
            throw new NaoEncontradoException("Este link expirou. Peça um novo ao comprador.");

        return link;
    }
}

public record ObterOrdemPublicaQuery(string Token) : IRequest<OrdemPublicaDto>;

public class ObterOrdemPublicaQueryHandler(IOrdensRepository repository) : IRequestHandler<ObterOrdemPublicaQuery, OrdemPublicaDto>
{
    public async Task<OrdemPublicaDto> Handle(ObterOrdemPublicaQuery request, CancellationToken cancellationToken)
    {
        var link = await LinkFornecedor.ValidarAsync(repository, request.Token);
        await repository.RegistrarAcessoAsync(link.Id);

        var ordem = await repository.ObterPublicaAsync(link.IdOrdem) ?? throw new NaoEncontradoException("Link inválido.");
        ordem.Respondida = link.DataResposta is not null;
        ordem.ExpiraEm = link.ExpiraEm;
        return ordem;
    }
}

public record ResponderOrdemCommand(string Token, RespostaFornecedorInput Resposta) : IRequest<char>
{
    public string? Ip { get; init; }
}

public class ResponderOrdemCommandValidator : AbstractValidator<ResponderOrdemCommand>
{
    public ResponderOrdemCommandValidator()
    {
        RuleFor(x => x.Resposta).NotNull();
        RuleFor(x => x.Resposta.Motivo).MaximumLength(2000);
        RuleFor(x => x.Resposta.Motivo).NotEmpty().When(x => x.Resposta.Recusar).WithMessage("Informe o motivo da recusa.");
        RuleFor(x => x.Resposta.Itens).NotEmpty().When(x => !x.Resposta.Recusar).WithMessage("Responda os itens da ordem de compra.");
        RuleForEach(x => x.Resposta.Itens).ChildRules(item =>
        {
            item.RuleFor(i => i.QuantidadeConfirmada).GreaterThanOrEqualTo(0);
            item.RuleFor(i => i.PrazoEntrega!.Value.Date).GreaterThanOrEqualTo(_ => DateTime.Today)
                .When(i => i.PrazoEntrega.HasValue)
                .OverridePropertyName(nameof(RespostaItemInput.PrazoEntrega))
                .WithMessage("O prazo de entrega não pode estar no passado.");
            item.RuleFor(i => i.MarcaModelo).MaximumLength(150);
            item.RuleFor(i => i.Observacao).MaximumLength(1000);
        }).When(x => !x.Resposta.Recusar);
    }
}

public class ResponderOrdemCommandHandler(IOrdensRepository repository) : IRequestHandler<ResponderOrdemCommand, char>
{
    public async Task<char> Handle(ResponderOrdemCommand request, CancellationToken cancellationToken)
    {
        var link = await LinkFornecedor.ValidarAsync(repository, request.Token);

        if (link.DataResposta is not null)
            throw new RegraNegocioException("Esta ordem de compra já foi respondida.");

        var ordem = await repository.ObterAsync(link.IdOrdem) ?? throw new NaoEncontradoException("Link inválido.");
        if (ordem.Situacao != SituacaoOrdem.EnviadaFornecedor)
            throw new RegraNegocioException("Esta ordem de compra não está aguardando resposta.");

        var situacao = RegrasOrdem.AvaliarResposta(ordem, request.Resposta);
        var resposta = request.Resposta with { Motivo = request.Resposta.Motivo?.Trim() };

        if (!await repository.ResponderAsync(link.Id, link.IdOrdem, situacao, resposta, request.Ip))
            throw new RegraNegocioException("Esta ordem de compra já foi respondida.");

        return situacao;
    }
}
