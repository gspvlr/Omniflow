using Omniflow.Application.Dtos.Insignias;
using Omniflow.Application.Exceptions;
using Omniflow.Application.Interfaces.Insignias;
using Omniflow.Application.Interfaces.Preferencias;
using Omniflow.Domain.Insignias;

namespace Omniflow.Application.Insignias;

public class InsigniasServico(IInsigniasRepository repo, IPreferenciasRepository preferencias)
{
    private static readonly HashSet<string> TiposUso = ["ACESSO", "TELA", "BUSCA", "APARENCIA"];

    public async Task<CatalogoInsigniasResponse> Catalogo(long idUsuario)
    {
        var resumo = (await repo.Resumo()).ToDictionary(r => r.Chave);
        var desligadas = await repo.Desligadas();
        var lista = CatalogoInsignias.Todas
            .Select(i => new InsigniaComResumo(i, resumo.GetValueOrDefault(i.Chave)?.Pessoas ?? 0, resumo.GetValueOrDefault(i.Chave)?.Ultima, !desligadas.Contains(i.Chave)))
            .ToList();
        return new CatalogoInsigniasResponse(lista, await repo.PodeAdministrar(idUsuario));
    }

    public async Task<IReadOnlyList<MinhaInsignia>> Minhas(long idUsuario)
    {
        var ordem = NivelInsignia.Ordem;
        return (await repo.Minhas(idUsuario))
            .Where(c => CatalogoInsignias.PorChave.ContainsKey(c.Chave))
            .GroupBy(c => c.Chave)
            .Select(g =>
            {
                var melhor = g.OrderByDescending(c => Array.IndexOf(ordem, c.Nivel ?? "")).ThenByDescending(c => c.ConcedidaEm).First();
                return new MinhaInsignia(CatalogoInsignias.PorChave[g.Key], melhor.Nivel, melhor.Periodo, g.Max(c => c.ConcedidaEm), g.Any(c => c.VistoEm is null));
            })
            .OrderByDescending(m => m.Nova).ThenByDescending(m => m.ConcedidaEm)
            .ToList();
    }

    public Task MarcarVistas(long idUsuario) => repo.MarcarVistas(idUsuario);

    public async Task<IReadOnlyList<ConcessaoInsignia>> Donos(string chave, long idUsuario)
    {
        await ExigirAdministrador(idUsuario, "Só o administrador das insígnias vê quem possui cada uma.");
        return await repo.Donos(chave);
    }

    public async Task<IReadOnlyList<UsuarioInsignia>> BuscarUsuarios(string termo, long idUsuario)
    {
        await ExigirAdministrador(idUsuario, "Só o administrador das insígnias busca pessoas.");
        return await repo.BuscarUsuarios(termo);
    }

    public async Task Conceder(string chave, ConcederInsigniaRequest request, long idAdministrador)
    {
        await ExigirAdministrador(idAdministrador, "Só o administrador das insígnias concede insígnias.");
        if (!CatalogoInsignias.PorChave.TryGetValue(chave, out var insignia))
            throw new RegraNegocioException("Insígnia desconhecida.");
        if (insignia.Origem != "M")
            throw new RegraNegocioException("Esta insígnia é concedida automaticamente pela regra; não dá para conceder à mão.");
        if (request.IdUsuario == idAdministrador)
            throw new RegraNegocioException("Não dá para conceder insígnia a si mesmo; peça a outro administrador.");
        if (string.IsNullOrWhiteSpace(request.Motivo) || request.Motivo.Trim().Length < 10)
            throw new RegraNegocioException("Descreva o motivo da concessão (mínimo de 10 letras).");
        await repo.Conceder(chave, request.IdUsuario, request.Motivo.Trim()[..Math.Min(400, request.Motivo.Trim().Length)], idAdministrador);
    }

    public async Task Revogar(long idConcessao, long idAdministrador)
    {
        await ExigirAdministrador(idAdministrador, "Só o administrador das insígnias revoga insígnias.");
        await repo.Revogar(idConcessao, idAdministrador);
    }

    public async Task Ligar(string chave, bool ligada, long idAdministrador)
    {
        await ExigirAdministrador(idAdministrador, "Só o administrador das insígnias liga e desliga insígnias.");
        if (!CatalogoInsignias.PorChave.ContainsKey(chave))
            throw new RegraNegocioException("Insígnia desconhecida.");
        await repo.Ligar(chave, ligada, idAdministrador);
    }

    public async Task<NovasInsigniasResponse> Uso(long idUsuario, UsoRequest request)
    {
        if (!TiposUso.Contains(request.Tipo)) throw new RegraNegocioException("Tipo de uso desconhecido.");
        var novo = await repo.RegistrarUso(idUsuario, request.Tipo, request.Chave);
        return new NovasInsigniasResponse(novo ? await repo.ApurarUsuario(idUsuario) : 0);
    }

    public Task<StatusCheckIn> StatusCheckIn(long idUsuario) => repo.StatusCheckIn(idUsuario, DateTime.Now);

    public Task<IReadOnlyList<DateTime>> DiasCheckIn(long idUsuario) => repo.DiasCheckIn(idUsuario);

    public async Task<StatusCheckIn> CheckIn(long idUsuario)
    {
        var agora = DateTime.Now;
        if (agora.Hour < 6 || agora.Hour >= 20)
            throw new RegraNegocioException("O check-in vale das 6h às 20h.");
        var antes = (await repo.Minhas(idUsuario)).Count;
        var status = await repo.CheckIn(idUsuario, agora);
        var depois = (await repo.Minhas(idUsuario)).Count;
        return status with { Novas = depois - antes };
    }

    public async Task<NovasInsigniasResponse> Conferir(long idUsuario)
    {
        await repo.RegistrarUso(idUsuario, "ACESSO", null);
        return new NovasInsigniasResponse(await repo.ApurarUsuario(idUsuario));
    }

    public async Task<PerfilConquistasResponse> DoUsuario(long id, long idUsuario)
    {
        var desligadas = await repo.Desligadas();
        var conquistas = await preferencias.ObterAsync(id, "conta.conquistas");
        var capa = await preferencias.ObterAsync(id, "perfil.capa");
        var ganhas = (await repo.Minhas(id))
            .Where(c => !desligadas.Contains(c.Chave) && CatalogoInsignias.PorChave.ContainsKey(c.Chave))
            .OrderByDescending(c => c.ConcedidaEm)
            .Select(c =>
            {
                var i = CatalogoInsignias.PorChave[c.Chave];
                return new PostMuralResponse(id, "", i.Chave, i.Nome, i.Categoria, i.Raridade, i.Icone, i.Texto, c.Nivel, c.ConcedidaEm, id == idUsuario, null);
            })
            .ToList();
        return new PerfilConquistasResponse(conquistas, ganhas, capa);
    }

    public async Task<IReadOnlyList<PostMuralResponse>> Mural(long idUsuario)
    {
        var desligadas = await repo.Desligadas();
        return (await repo.Mural())
            .Where(p => !desligadas.Contains(p.Chave) && CatalogoInsignias.PorChave.ContainsKey(p.Chave))
            .Select(p =>
            {
                var i = CatalogoInsignias.PorChave[p.Chave];
                return new PostMuralResponse(p.IdUsuario, p.NomeUsuario, i.Chave, i.Nome, i.Categoria, i.Raridade, i.Icone, i.Texto, p.Nivel, p.ConcedidaEm, p.IdUsuario == idUsuario, p.Foto);
            })
            .Take(30)
            .ToList();
    }

    public async Task<IReadOnlyList<ConquistaColaborador>> MeuCatalogo(long id)
    {
        var desligadas = await repo.Desligadas();
        var progresso = await repo.Progresso(id);
        var liberadas = await repo.TelasLiberadas(id);
        var ordem = NivelInsignia.Ordem;
        var minhas = (await repo.Minhas(id)).GroupBy(c => c.Chave)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(c => Array.IndexOf(ordem, c.Nivel ?? "")).ThenByDescending(c => c.ConcedidaEm).First());
        return CatalogoInsignias.Todas
            .Where(i => i.Situacao != "planejada" && !desligadas.Contains(i.Chave))
            .Where(i => minhas.ContainsKey(i.Chave) || i.Telas is not { Length: > 0 } || i.Telas.Any(t => liberadas.Contains(t.TrimEnd('/').ToLowerInvariant())))
            .Select(i =>
            {
                var ganhou = minhas.TryGetValue(i.Chave, out var c);
                var aberta = ganhou || i.Revelacao == "v";
                var oculta = !ganhou && i.Revelacao == "s";
                decimal? atual = null, alvo = null;
                if (i.Revelacao == "v" && progresso.TryGetValue(i.Chave, out var valor))
                {
                    atual = valor;
                    alvo = i.Niveis?.FirstOrDefault(n => n > valor) is int prox and > 0 ? prox
                        : int.TryParse(i.Chave.Split('-')[0], out var marco) ? marco
                        : i.Chave == "cinco-estrelas-no-menu" ? 5
                        : i.Chave == "kit-de-boas-vindas" ? 4
                        : SequenciaCheckIn.Serie.FirstOrDefault(s => s.Chave == i.Chave) is { Chave: not null } s ? s.Dias : null;
                }
                return new ConquistaColaborador(i.Chave, oculta ? "???" : i.Nome, i.Categoria, i.Raridade, i.Revelacao,
                    aberta ? i.Regra : i.Pista ?? "", aberta ? i.Passos : [], oculta ? null : i.Link, i.Telas ?? [],
                    oculta ? [] : i.Icone, oculta ? "?" : i.Texto, aberta ? i.Niveis : null, c?.Nivel, c?.ConcedidaEm, atual, alvo);
            })
            .ToList();
    }

    public async Task<NovasInsigniasResponse> Apurar(long idUsuario)
    {
        await ExigirAdministrador(idUsuario, "Só o administrador das insígnias roda a apuração.");
        return new NovasInsigniasResponse(await repo.Apurar());
    }

    private async Task ExigirAdministrador(long idUsuario, string mensagem)
    {
        if (!await repo.PodeAdministrar(idUsuario)) throw new AcessoNegadoException(mensagem);
    }
}
