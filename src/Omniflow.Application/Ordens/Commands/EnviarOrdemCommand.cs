using System.Globalization;
using System.Net;
using MediatR;
using Omniflow.Application.Comum;
using Omniflow.Application.Dtos.Ordens;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Domain;

namespace Omniflow.Application.Ordens.Commands;

public record EnviarOrdemCommand(long Id, long IdUsuario) : IRequest<LinkFornecedorDto>;

public class EnviarOrdemCommandHandler(
    AcessoOrdem acesso,
    IOrdensRepository repository,
    IEmailService email,
    ConfiguracaoFornecedor configuracao) : IRequestHandler<EnviarOrdemCommand, LinkFornecedorDto>
{
    private static readonly CultureInfo PtBr = new("pt-BR");

    public async Task<LinkFornecedorDto> Handle(EnviarOrdemCommand request, CancellationToken cancellationToken)
    {
        var ordem = await acesso.ObterDeComprasAsync(request.Id, request.IdUsuario, SituacaoOrdem.Emitida, SituacaoOrdem.EnviadaFornecedor);

        if (string.IsNullOrWhiteSpace(ordem.EmailFornecedor))
            throw new RegraNegocioException("Informe o e-mail do fornecedor na OC antes de enviar.");

        var (token, hash) = Seguranca.GerarToken();
        var expiraEm = DateTime.UtcNow.AddDays(configuracao.ValidadeLinkDias);

        if (!await repository.EnviarAsync(request.Id, ordem.Situacao, hash, ordem.EmailFornecedor, expiraEm, request.IdUsuario))
            throw new RegraNegocioException("A ordem de compra mudou de situação. Atualize a tela.");

        var link = $"{configuracao.UrlPortal.TrimEnd('/')}/{token}";
        var enviado = true;
        try
        {
            await email.EnviarAsync(ordem.EmailFornecedor, $"Ordem de compra OC-{ordem.Numero:D6} · {ordem.Filial}", Corpo(ordem, link, expiraEm));
        }
        catch (Exception)
        {
            enviado = false;
        }

        return new LinkFornecedorDto(link, expiraEm, ordem.EmailFornecedor, enviado);
    }

    private static string Corpo(OrdemDto ordem, string link, DateTime expiraEm)
    {
        var contato = WebUtility.HtmlEncode(ordem.ContatoFornecedor ?? ordem.Fornecedor);
        var filial = WebUtility.HtmlEncode(ordem.Filial);
        var url = WebUtility.HtmlEncode(link);
        var prazo = TimeZoneInfo.ConvertTimeFromUtc(expiraEm, TimeZoneInfo.Local).ToString("dd/MM/yyyy");

        return $"""
            <div style="font-family:Arial,sans-serif;color:#333;max-width:560px">
              <p>Olá, {contato}.</p>
              <p>A <strong>{filial}</strong> emitiu a ordem de compra <strong>OC-{ordem.Numero:D6}</strong>
                 no valor de <strong>{ordem.ValorTotal.ToString("C", PtBr)}</strong>.</p>
              <p>Pelo link abaixo você confere os itens e confirma quantidades, prazo de entrega e marca/modelo:</p>
              <p><a href="{url}" style="background:#ED6D05;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Abrir ordem de compra</a></p>
              <p style="font-size:12px;color:#777">Link válido até {prazo}. Não compartilhe: ele dá acesso a esta OC.</p>
            </div>
            """;
    }
}
