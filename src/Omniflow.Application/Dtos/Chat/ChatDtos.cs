namespace Omniflow.Application.Dtos.Chat;

public class ChatResumoDto
{
    public string Tipo { get; set; } = "";
    public long Id { get; set; }
    public string Titulo { get; set; } = "";
    public long? IdAutorUltima { get; set; }
    public string? AutorUltima { get; set; }
    public string? UltimaMensagem { get; set; }
    public DateTime Data { get; set; }
    public int NaoLidas { get; set; }
}

public record NovoChatInput(List<long>? Participantes, string? Nome);
