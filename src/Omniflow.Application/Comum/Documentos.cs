namespace Omniflow.Application.Comum;

public static class Documentos
{
    public static string Digitos(string? valor) => new((valor ?? "").Where(char.IsDigit).ToArray());

    public static bool CpfValido(string? valor)
    {
        var cpf = Digitos(valor);
        if (cpf.Length != 11 || cpf.Distinct().Count() == 1)
            return false;

        return Verificador(cpf[..9]) == cpf[9] && Verificador(cpf[..10]) == cpf[10];
    }

    private static char Verificador(string numeros)
    {
        var soma = numeros.Select((d, i) => (d - '0') * (numeros.Length + 1 - i)).Sum();
        var resto = soma * 10 % 11;
        return (char)('0' + (resto == 10 ? 0 : resto));
    }
}
