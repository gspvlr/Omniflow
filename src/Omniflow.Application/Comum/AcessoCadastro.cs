using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;

namespace Omniflow.Application.Comum;

public class AcessoCadastro(IGeralRepository geral)
{
    public async Task GarantirAsync(long idUsuario, long idModulo, string cadastro)
    {
        if (!await geral.PossuiModuloEmAlgumaFilialAsync(idUsuario, idModulo))
            throw new AcessoNegadoException($"Você não tem acesso ao cadastro de {cadastro}.");
    }

    public Task<IEnumerable<long>> FiliaisPermitidasAsync(long idUsuario, long idModulo) =>
        geral.IdsFiliaisDoModuloAsync(idUsuario, idModulo);

    public async Task GarantirFiliaisAsync(long idUsuario, long idModulo, IEnumerable<long> filiais, string mensagem)
    {
        var permitidas = (await geral.IdsFiliaisDoModuloAsync(idUsuario, idModulo)).ToHashSet();
        if (filiais.Any(f => !permitidas.Contains(f)))
            throw new AcessoNegadoException(mensagem);
    }
}
