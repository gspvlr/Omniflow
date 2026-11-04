using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;
using FluentValidation;

namespace Omniflow.Application.Comum;

public static class Seguranca
{
    public static (string Token, string Hash) GerarToken()
    {
        var token = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));
        return (token, HashToken(token));
    }

    public static string HashToken(string token) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    public static IRuleBuilderOptions<T, string> SenhaForte<T>(this IRuleBuilder<T, string> regra) =>
        regra.NotEmpty()
            .MinimumLength(8).WithMessage("A senha precisa ter ao menos 8 caracteres.")
            .MaximumLength(200)
            .Must(s => s is not null && s.Any(char.IsLetter) && s.Any(char.IsDigit))
            .WithMessage("A senha precisa ter letras e números.");
}
