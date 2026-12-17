using System.Security.Cryptography;

namespace Omniflow.Application.Auth;

public static class SenhaHasher
{
    private const string Algoritmo = "PBKDF2-SHA256";
    public const int IteracoesAtuais = 600_000;

    public static string Gerar(string senha)
    {
        var sal = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(senha, sal, IteracoesAtuais, HashAlgorithmName.SHA256, 32);
        return $"{Algoritmo}${IteracoesAtuais}${Convert.ToBase64String(sal)}${Convert.ToBase64String(hash)}";
    }

    public static bool PrecisaAtualizar(string senhaHash)
    {
        var partes = senhaHash.Split('$');
        return partes.Length != 4 || partes[0] != Algoritmo || !int.TryParse(partes[1], out var n) || n < IteracoesAtuais;
    }

    public static bool Verificar(string senha, string senhaHash)
    {
        var partes = senhaHash.Split('$');
        if (partes.Length != 4 || partes[0] != Algoritmo || !int.TryParse(partes[1], out var iteracoes) || iteracoes <= 0)
            return false;

        var sal = Convert.FromBase64String(partes[2]);
        var esperado = Convert.FromBase64String(partes[3]);
        var hash = Rfc2898DeriveBytes.Pbkdf2(senha, sal, iteracoes, HashAlgorithmName.SHA256, esperado.Length);
        return CryptographicOperations.FixedTimeEquals(hash, esperado);
    }
}
