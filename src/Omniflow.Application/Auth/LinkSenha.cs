using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Auth;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Auth;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Domain;

namespace Omniflow.Application.Auth;

public class LinkSenha(IAuthRepository repository, IEmailService email, ConfiguracaoApp app)
{
    public async Task<bool> EnviarAsync(long idUsuario, string nome, string emailDestino, char finalidade)
    {
        var definir = finalidade == FinalidadeLinkSenha.Definir;
        var (token, hash) = Seguranca.GerarToken();
        await repository.CriarTokenSenhaAsync(idUsuario, finalidade, hash, DateTime.UtcNow.AddHours(definir ? 72 : 1));

        var html = ModeloEmail.Montar(
            $"Olá, {nome}.",
            definir
                ? "Seu acesso ao Omniflow foi criado. Defina sua senha para começar."
                : "Recebemos um pedido para redefinir sua senha do Omniflow.",
            definir ? "Definir minha senha" : "Redefinir senha",
            $"{app.UrlFront.TrimEnd('/')}/definir-senha/{token}",
            definir ? "O link vale por 72 horas." : "O link vale por 1 hora. Se não foi você, ignore este e-mail.");

        try
        {
            await email.EnviarAsync(emailDestino, definir ? "Bem-vindo ao Omniflow" : "Redefinição de senha · Omniflow", html);
            return true;
        }
        catch (Exception)
        {
            return false;
        }
    }

    public async Task<TokenSenhaInfo> ValidarAsync(string token)
    {
        var info = await repository.ObterTokenSenhaAsync(Seguranca.HashToken(token))
            ?? throw new NaoEncontradoException("Link inválido.");

        if (info.UsadoEm is not null)
            throw new NaoEncontradoException("Este link já foi usado. Se precisar, peça um novo em \"Esqueci minha senha\".");

        if (info.ExpiraEm <= DateTime.UtcNow)
            throw new NaoEncontradoException("Este link expirou. Peça um novo em \"Esqueci minha senha\".");

        return info;
    }
}
