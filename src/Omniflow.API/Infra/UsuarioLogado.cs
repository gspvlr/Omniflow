using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Omniflow.API.Infra;

public static class UsuarioLogado
{
    public static long IdUsuario(this ClaimsPrincipal usuario) =>
        long.Parse(usuario.FindFirstValue(ClaimTypes.NameIdentifier) ?? usuario.FindFirstValue(JwtRegisteredClaimNames.Sub)!);
}
