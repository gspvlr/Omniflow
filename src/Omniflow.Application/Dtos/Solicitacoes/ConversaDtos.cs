namespace Omniflow.Application.Dtos.Solicitacoes;

public class MensagemDto
{
    public long Id { get; set; }
    public long IdUsuario { get; set; }
    public string Autor { get; set; } = "";
    public string Texto { get; set; } = "";
    public DateTime DataCriacao { get; set; }
    public bool Minha { get; set; }
    public List<long> Mencionados { get; set; } = [];
    public string? AnexoNome { get; set; }
    public string? AnexoTipo { get; set; }
    public int? AnexoTamanho { get; set; }
}

public class ReacaoDto
{
    public long IdMensagem { get; set; }
    public long IdUsuario { get; set; }
    public string Usuario { get; set; } = "";
    public string Emoji { get; set; } = "";
}

public class MencaoDto
{
    public long IdMensagem { get; set; }
    public long IdUsuario { get; set; }
}

public class ParticipanteDto
{
    public long Id { get; set; }
    public string Nome { get; set; } = "";
    public string Papel { get; set; } = "";
}

public class AnexoDto
{
    public string Nome { get; set; } = "";
    public string Tipo { get; set; } = "";
    public byte[] Conteudo { get; set; } = [];
}

public record ConversaDto(IEnumerable<ParticipanteDto> Participantes, IEnumerable<MensagemDto> Mensagens, IEnumerable<ReacaoDto> Reacoes);

public class NaoLidasDto
{
    public long IdSolicitacao { get; set; }
    public int Quantidade { get; set; }
}

public record MensagemInput(string Texto, List<long>? Mencionados);

public record ReacaoInput(string Emoji);

public record LeituraInput(long AteId);
