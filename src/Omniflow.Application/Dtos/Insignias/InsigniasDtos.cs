namespace Omniflow.Application.Dtos.Insignias;

public record ConcessaoDto(string Chave, int Nivel, DateTime ConcedidaEm, bool Nova);

public record InsigniaDto(
    string Chave, string Nome, string Raridade, string Revelacao, string? Regra, string? Porque, string? Pista, string Icone,
    decimal[]? Niveis, string? Unidade, decimal? Valor, decimal Alvo, int Nivel, bool Conquistada, DateTime? ConcedidaEm, bool Nova);
