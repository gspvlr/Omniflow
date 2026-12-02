using Omniflow.Application.Dtos.Solicitacoes;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Domain;

namespace Omniflow.Application.Solicitacoes;

public class AcessoSolicitacao(ISolicitacoesRepository repository, IGeralRepository geral)
{
    private static readonly char[] PropostasOcultasAoSolicitante =
    [
        SituacaoSolicitacao.Rascunho,
        SituacaoSolicitacao.AguardandoCotacao,
        SituacaoSolicitacao.EmCotacao
    ];

    public async Task<SolicitacaoDto> ObterVisivelAsync(long id, long idUsuario)
    {
        var solicitacao = await repository.ObterAsync(id)
            ?? throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.IdSolicitante == idUsuario || await EhEquipeDeCompraOuAprovadorAsync(solicitacao, idUsuario))
            return solicitacao;

        throw new NaoEncontradoException("Solicitação não encontrada.");
    }

    public async Task<SolicitacaoDto> ObterComPropostasVisiveisAsync(long id, long idUsuario)
    {
        var solicitacao = await ObterVisivelAsync(id, idUsuario);

        if (solicitacao.IdSolicitante == idUsuario
            && PropostasOcultasAoSolicitante.Contains(solicitacao.Situacao)
            && !await EhEquipeDeCompraOuAprovadorAsync(solicitacao, idUsuario))
            throw new RegraNegocioException("As propostas ficam visíveis quando o comprador concluir a cotação.");

        return solicitacao;
    }

    public async Task<SolicitacaoDto> ObterDoCompradorAsync(long id, long idUsuario, char situacaoEsperada)
    {
        var solicitacao = await repository.ObterAsync(id)
            ?? throw new NaoEncontradoException("Solicitação não encontrada.");

        if (!await geral.PossuiModuloAsync(idUsuario, solicitacao.IdFilial, Modulos.Cotacoes))
            throw new NaoEncontradoException("Solicitação não encontrada.");

        if (solicitacao.Situacao != situacaoEsperada)
            throw new RegraNegocioException("A solicitação não está na etapa esperada para esta ação.");

        if (situacaoEsperada == SituacaoSolicitacao.EmCotacao && solicitacao.IdComprador != idUsuario)
            throw new AcessoNegadoException("Esta solicitação está sendo cotada por outro comprador.");

        return solicitacao;
    }

    private async Task<bool> EhEquipeDeCompraOuAprovadorAsync(SolicitacaoDto solicitacao, long idUsuario) =>
        solicitacao.Situacao != SituacaoSolicitacao.Rascunho
        && (await geral.PossuiModuloAsync(idUsuario, solicitacao.IdFilial, Modulos.Cotacoes)
            || await geral.PossuiModuloAsync(idUsuario, solicitacao.IdFilial, Modulos.VisaoGeral)
            || await repository.EhAprovadorAsync(solicitacao.Id, idUsuario));
}
