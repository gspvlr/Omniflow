namespace Omniflow.Application.Dtos.Inicio;

public class FavoritoDto
{
    public long IdModulo { get; set; }
    public string Descricao { get; set; } = "";
    public string Grupo { get; set; } = "";
    public string Url { get; set; } = "";
}

public record PendenciaDto(string Chave, string Titulo, int Quantidade, string Url);

public record OrcamentoDepartamentoDto(long Id, decimal OrcamentoMensal);
