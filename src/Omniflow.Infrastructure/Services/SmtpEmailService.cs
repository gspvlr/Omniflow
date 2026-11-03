using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;
using Omniflow.Application.Interfaces.Geral;

namespace Omniflow.Infrastructure.Services;

public class SmtpEmailService(IConfiguration configuration) : IEmailService
{
    public async Task EnviarAsync(string para, string assunto, string html)
    {
        var secao = configuration.GetSection("Email");
        using var cliente = new SmtpClient(secao["Host"], int.Parse(secao["Porta"] ?? "25"))
        {
            EnableSsl = bool.TryParse(secao["Ssl"], out var ssl) && ssl
        };

        if (!string.IsNullOrEmpty(secao["Usuario"]))
            cliente.Credentials = new NetworkCredential(secao["Usuario"], secao["Senha"]);

        using var mensagem = new MailMessage
        {
            From = new MailAddress(secao["Remetente"]!, secao["NomeRemetente"]),
            Subject = assunto,
            Body = html,
            IsBodyHtml = true
        };
        mensagem.To.Add(para);

        await cliente.SendMailAsync(mensagem);
    }
}
