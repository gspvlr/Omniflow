using Omniflow.Application.Dtos.Usuarios;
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

    public async Task GarantirPodeConcederAsync(long idEditor, IEnumerable<PermissaoInput> permissoes)
    {
        var filiais = (await geral.IdsFiliaisDoModuloAsync(idEditor, Modulos.Usuarios)).ToHashSet();
        if (permissoes.Any(p => !filiais.Contains(p.IdFilial)))
            throw new AcessoNegadoException("Você só pode dar acessos nas filiais em que administra usuários.");
    }

    public Task<IEnumerable<long>> FiliaisAdministradasAsync(long idEditor) =>
        geral.IdsFiliaisDoModuloAsync(idEditor, Modulos.Usuarios);

    public async Task GarantirPodeVerAsync(long idEditor, UsuarioDto alvo)
    {
        if (alvo.Id == idEditor)
            return;

        var filiais = (await geral.IdsFiliaisDoModuloAsync(idEditor, Modulos.Usuarios)).ToHashSet();
        var visivel = alvo.Permissoes.Count > 0
            ? alvo.Permissoes.Any(p => filiais.Contains(p.IdFilial))
            : alvo.IdFilial is { } filial && filiais.Contains(filial);
        if (!visivel)
            throw new AcessoNegadoException("Este usuário pertence a filiais que você não administra.");
    }

    public async Task GarantirPodeGerenciarAsync(long idEditor, UsuarioDto alvo)
    {
        if (alvo.Id == idEditor)
            return;

        var filiais = (await geral.IdsFiliaisDoModuloAsync(idEditor, Modulos.Usuarios)).ToHashSet();
        if (alvo.Permissoes.Count == 0)
        {
            if (alvo.IdFilial is not { } filial || !filiais.Contains(filial))
                throw new AcessoNegadoException("Este usuário pertence a uma filial que você não administra.");
            return;
        }

        if (alvo.Permissoes.Any(p => !filiais.Contains(p.IdFilial)))
            throw new AcessoNegadoException("Este usuário tem acessos em filiais que você não administra.");
    }

    public static void GarantirSemAutoPromocao(long idEditor, UsuarioDto alvo, UsuarioDadosInput dados)
    {
        if (alvo.Id != idEditor)
            return;

        var atuais = alvo.Permissoes.Select(p => (p.IdFilial, p.IdModulo)).ToHashSet();
        var novas = dados.Permissoes.Select(p => (p.IdFilial, p.IdModulo)).ToHashSet();
        if (!atuais.SetEquals(novas))
            throw new RegraNegocioException("Você não pode alterar os próprios acessos. Peça a outro administrador.");

        if (!string.Equals(alvo.Email, dados.Email, StringComparison.OrdinalIgnoreCase))
            throw new RegraNegocioException("Você não pode alterar o próprio e-mail por aqui. Peça a outro administrador.");
    }
}
