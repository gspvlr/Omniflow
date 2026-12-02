namespace Omniflow.Application.Dtos.Tarefas;

public class TarefaDto
{
    public long Id { get; init; }
    public string Titulo { get; init; } = "";
    public string? Descricao { get; init; }
    public string Tipo { get; init; } = "outro";
    public DateTime? Prazo { get; init; }
    public long IdResponsavel { get; init; }
    public string Responsavel { get; init; } = "";
    public long IdCriador { get; init; }
    public string Criador { get; init; } = "";
    public long? IdSolicitacao { get; init; }
    public long? NumeroSolicitacao { get; init; }
    public string? TituloSolicitacao { get; init; }
    public DateTime? ConcluidaEm { get; init; }
    public DateTime CriadaEm { get; init; }
}

public record TarefaDadosInput(string Titulo, string? Descricao, string? Tipo, DateTime? Prazo, long? IdResponsavel, long? IdSolicitacao);
