namespace Omniflow.Application.Interfaces.Geral;

public interface IEmailService
{
    Task EnviarAsync(string para, string assunto, string html);
}
