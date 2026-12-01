using FluentValidation;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Geral;
using Omniflow.Application.Dtos.Tarefas;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Tarefas;
using Omniflow.Application.Solicitacoes;

namespace Omniflow.Application.Tarefas;

public static class RegrasTarefa
{
    public static readonly string[] Tipos = ["ligar", "email", "reuniao", "cobrar", "outro"];

    public static TarefaDadosInput Normalizar(TarefaDadosInput dados) => dados with
    {
        Titulo = Textos.Juntar(dados.Titulo),
        Descricao = string.IsNullOrWhiteSpace(dados.Descricao) ? null : dados.Descricao.Trim(),
        Tipo = string.IsNullOrWhiteSpace(dados.Tipo) ? "outro" : dados.Tipo.Trim().ToLowerInvariant()
    };

    public static async Task<long> ResponsavelPermitidoAsync(ITarefasRepository repository, long? idResponsavel, long idUsuario)
    {
        var responsavel = idResponsavel ?? idUsuario;
        if (responsavel != idUsuario && !(await repository.EquipeAsync(idUsuario)).Any(p => p.Id == responsavel))
            throw new AcessoNegadoException("Você só pode passar tarefas para você ou para alguém da sua equipe.");
        return responsavel;
    }
}

public class TarefaDadosValidator : AbstractValidator<TarefaDadosInput>
{
    public TarefaDadosValidator()
    {
        RuleFor(x => x.Titulo).Must(t => !string.IsNullOrWhiteSpace(t)).WithMessage("Informe o título da tarefa.")
            .Must(t => Textos.Juntar(t).Length <= 150).WithMessage("Use no máximo 150 caracteres no título.");
        RuleFor(x => x.Descricao).MaximumLength(2000);
        RuleFor(x => x.Tipo).Must(t => string.IsNullOrWhiteSpace(t) || RegrasTarefa.Tipos.Contains(t.Trim().ToLowerInvariant()))
            .WithMessage("Tipo de tarefa inválido.");
    }
}

public record ListarTarefasQuery(long IdUsuario, bool Equipe) : IRequest<IEnumerable<TarefaDto>>;

public class ListarTarefasQueryHandler(ITarefasRepository repository) : IRequestHandler<ListarTarefasQuery, IEnumerable<TarefaDto>>
{
    public Task<IEnumerable<TarefaDto>> Handle(ListarTarefasQuery request, CancellationToken cancellationToken) =>
        repository.ListarAsync(request.IdUsuario, request.Equipe);
}

public record ListarEquipeQuery(long IdUsuario) : IRequest<IEnumerable<OpcaoDto>>;

public class ListarEquipeQueryHandler(ITarefasRepository repository) : IRequestHandler<ListarEquipeQuery, IEnumerable<OpcaoDto>>
{
    public Task<IEnumerable<OpcaoDto>> Handle(ListarEquipeQuery request, CancellationToken cancellationToken) =>
        repository.EquipeAsync(request.IdUsuario);
}

public record CriarTarefaCommand(TarefaDadosInput Dados) : IRequest<long>
{
    public long IdUsuario { get; init; }
}

public class CriarTarefaCommandValidator : AbstractValidator<CriarTarefaCommand>
{
    public CriarTarefaCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new TarefaDadosValidator());
}

public class CriarTarefaCommandHandler(ITarefasRepository repository, AcessoSolicitacao solicitacoes) : IRequestHandler<CriarTarefaCommand, long>
{
    public async Task<long> Handle(CriarTarefaCommand request, CancellationToken cancellationToken)
    {
        var dados = RegrasTarefa.Normalizar(request.Dados);
        var responsavel = await RegrasTarefa.ResponsavelPermitidoAsync(repository, dados.IdResponsavel, request.IdUsuario);
        if (dados.IdSolicitacao is { } idSolicitacao) await solicitacoes.ObterVisivelAsync(idSolicitacao, request.IdUsuario);
        return await repository.CriarAsync(dados, responsavel, request.IdUsuario);
    }
}

public record EditarTarefaCommand(long Id, TarefaDadosInput Dados) : IRequest
{
    public long IdUsuario { get; init; }
}

public class EditarTarefaCommandValidator : AbstractValidator<EditarTarefaCommand>
{
    public EditarTarefaCommandValidator() => RuleFor(x => x.Dados).NotNull().SetValidator(new TarefaDadosValidator());
}

public class EditarTarefaCommandHandler(ITarefasRepository repository, AcessoSolicitacao solicitacoes) : IRequestHandler<EditarTarefaCommand>
{
    public async Task Handle(EditarTarefaCommand request, CancellationToken cancellationToken)
    {
        var atual = await repository.ObterVisivelAsync(request.Id, request.IdUsuario) ?? throw new NaoEncontradoException("Tarefa não encontrada.");
        var dados = RegrasTarefa.Normalizar(request.Dados);
        var responsavel = dados.IdResponsavel is null || dados.IdResponsavel == atual.IdResponsavel
            ? atual.IdResponsavel
            : await RegrasTarefa.ResponsavelPermitidoAsync(repository, dados.IdResponsavel, request.IdUsuario);
        if (dados.IdSolicitacao is { } idSolicitacao && idSolicitacao != atual.IdSolicitacao) await solicitacoes.ObterVisivelAsync(idSolicitacao, request.IdUsuario);
        await repository.EditarAsync(request.Id, dados, responsavel);
    }
}

public record ConcluirTarefaCommand(long Id, bool Concluida, long IdUsuario) : IRequest;

public class ConcluirTarefaCommandHandler(ITarefasRepository repository) : IRequestHandler<ConcluirTarefaCommand>
{
    public async Task Handle(ConcluirTarefaCommand request, CancellationToken cancellationToken)
    {
        _ = await repository.ObterVisivelAsync(request.Id, request.IdUsuario) ?? throw new NaoEncontradoException("Tarefa não encontrada.");
        await repository.ConcluirAsync(request.Id, request.Concluida);
    }
}

public record ExcluirTarefaCommand(long Id, long IdUsuario) : IRequest;

public class ExcluirTarefaCommandHandler(ITarefasRepository repository) : IRequestHandler<ExcluirTarefaCommand>
{
    public async Task Handle(ExcluirTarefaCommand request, CancellationToken cancellationToken)
    {
        _ = await repository.ObterVisivelAsync(request.Id, request.IdUsuario) ?? throw new NaoEncontradoException("Tarefa não encontrada.");
        await repository.ExcluirAsync(request.Id);
    }
}
