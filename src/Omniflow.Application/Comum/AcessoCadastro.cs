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
}
