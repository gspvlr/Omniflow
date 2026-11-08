namespace Omniflow.Application.Comum;

public static class Enderecos
{
    private static readonly HashSet<string> Ufs =
    [
        "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
        "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"
    ];

    public static bool CepValido(string? cep) => string.IsNullOrWhiteSpace(cep) || Documentos.Digitos(cep).Length == 8;

    public static bool UfValida(string? uf) => string.IsNullOrWhiteSpace(uf) || Ufs.Contains(uf.Trim().ToUpperInvariant());

    public static string Compor(string logradouro, string? numero, string? complemento, string? bairro, string? cidade, string? uf, string? cep) =>
        string.Join(" - ", new[]
        {
            numero is null ? logradouro : $"{logradouro}, {numero}",
            complemento,
            bairro,
            string.Join('/', new[] { cidade, uf }.OfType<string>()),
            cep is null ? null : $"CEP {cep[..5]}-{cep[5..]}"
        }.Where(parte => !string.IsNullOrEmpty(parte)));
}
