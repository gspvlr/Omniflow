namespace Omniflow.Application.Comum;

public static class Textos
{
    public static string Juntar(string? valor) =>
        string.Join(' ', (valor ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries));

    public static string? Opcional(string? valor) =>
        string.IsNullOrWhiteSpace(valor) ? null : Juntar(valor.Trim());
}
