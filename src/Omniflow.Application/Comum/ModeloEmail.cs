using System.Net;

namespace Omniflow.Application.Comum;

public record ConfiguracaoApp(string UrlFront);

public static class ModeloEmail
{
    public static string Montar(string saudacao, string mensagem, string textoBotao, string link, string rodape) => $"""
        <div style="font-family:Arial,sans-serif;color:#22272B;max-width:560px">
          <p>{WebUtility.HtmlEncode(saudacao)}</p>
          <p>{WebUtility.HtmlEncode(mensagem)}</p>
          <p><a href="{WebUtility.HtmlEncode(link)}" style="background:#55D8F2;color:#22272B;font-weight:bold;padding:10px 18px;border-radius:6px;text-decoration:none">{WebUtility.HtmlEncode(textoBotao)}</a></p>
          <p style="font-size:12px;color:#5B6670">{WebUtility.HtmlEncode(rodape)}</p>
        </div>
        """;
}
