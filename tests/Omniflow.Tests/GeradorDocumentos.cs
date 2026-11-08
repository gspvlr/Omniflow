namespace Omniflow.Tests;

public static class GeradorDocumentos
{
    public static string NovoCnpj()
    {
        var numeros = string.Concat(Enumerable.Range(0, 12).Select(_ => Random.Shared.Next(10)));
        numeros += DigitoCnpj(numeros);
        return numeros + DigitoCnpj(numeros);
    }

    public static string NovoCpf()
    {
        var numeros = string.Concat(Enumerable.Range(0, 9).Select(_ => Random.Shared.Next(10)));
        numeros += DigitoCpf(numeros);
        return numeros + DigitoCpf(numeros);
    }

    public static string ComMascaraCnpj(string cnpj) => $"{cnpj[..2]}.{cnpj[2..5]}.{cnpj[5..8]}/{cnpj[8..12]}-{cnpj[12..]}";

    public static string ComMascaraCpf(string cpf) => $"{cpf[..3]}.{cpf[3..6]}.{cpf[6..9]}-{cpf[9..]}";

    public static string Sufixo() => Guid.NewGuid().ToString("N")[..8];

    private static int DigitoCnpj(string numeros)
    {
        int[] pesos = numeros.Length == 12
            ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
            : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        var resto = numeros.Select((d, i) => (d - '0') * pesos[i]).Sum() % 11;
        return resto < 2 ? 0 : 11 - resto;
    }

    private static int DigitoCpf(string numeros)
    {
        var resto = numeros.Select((d, i) => (d - '0') * (numeros.Length + 1 - i)).Sum() % 11;
        return resto < 2 ? 0 : 11 - resto;
    }
}
