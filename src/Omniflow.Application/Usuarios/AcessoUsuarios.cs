using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Domain;

namespace Omniflow.Application.Usuarios;

public class AcessoUsuarios(IGeralRepository geral)
{
    public async Task GarantirAsync(long idUsuario)
    {
        if (!await geral.PossuiModuloEmAlgumaFilialAsync(idUsuario, Modulos.Usuarios))
            throw new AcessoNegadoException("Você não tem acesso ao cadastro de usuários.");
    }
}
