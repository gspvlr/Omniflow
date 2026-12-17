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

    public static bool CnpjValido(string? valor)
    {
        var cnpj = Digitos(valor);
        if (cnpj.Length != 14 || cnpj.Distinct().Count() == 1)
            return false;

        return VerificadorCnpj(cnpj[..12]) == cnpj[12] && VerificadorCnpj(cnpj[..13]) == cnpj[13];
    }

    public static bool DocumentoValido(string? valor) =>
        Digitos(valor).Length == 11 ? CpfValido(valor) : CnpjValido(valor);

    public static string? MascararCpf(string? valor)
    {
        var cpf = Digitos(valor);
        return cpf.Length == 11 ? $"***.{cpf[3..6]}.{cpf[6..9]}-**" : valor;
    }

    public static bool TelefoneValido(string? valor) => Digitos(valor).Length is 0 or 10 or 11;

    private static char Verificador(string numeros)
    {
        var soma = numeros.Select((d, i) => (d - '0') * (numeros.Length + 1 - i)).Sum();
        var resto = soma * 10 % 11;
        return (char)('0' + (resto == 10 ? 0 : resto));
    }

    private static char VerificadorCnpj(string numeros)
    {
        var soma = numeros.Select((d, i) => (d - '0') * ((numeros.Length - 1 - i) % 8 + 2)).Sum();
        var resto = soma % 11;
        return (char)('0' + (resto < 2 ? 0 : 11 - resto));
    }
}
