using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Omniflow.Application.Dtos.Auth;

namespace Omniflow.API.Infra;

public class TokenService(IConfiguration configuration)
{
    public const string ClaimCarimbo = "carimbo";

    public LoginRespostaDto Gerar(UsuarioAutenticadoDto usuario)
    {
        var expiraEm = DateTime.UtcNow.AddHours(8);
        var chave = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuration["Jwt:Key"]!));
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = configuration["Jwt:Issuer"],
            Audience = configuration["Jwt:Audience"],
            Expires = expiraEm,
            SigningCredentials = new SigningCredentials(chave, SecurityAlgorithms.HmacSha256),
            Claims = new Dictionary<string, object>
            {
                [JwtRegisteredClaimNames.Sub] = usuario.Id.ToString(),
                [JwtRegisteredClaimNames.Name] = usuario.Nome,
                [ClaimCarimbo] = usuario.Carimbo.ToString()
            }
        });

        return new LoginRespostaDto(token, expiraEm, usuario.Nome, usuario.TrocarSenha);
    }
}
