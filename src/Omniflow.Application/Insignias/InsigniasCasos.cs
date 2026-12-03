using MediatR;
using Omniflow.Application.Dtos.Insignias;
using Omniflow.Application.Interfaces.Insignias;
using Omniflow.Domain;

namespace Omniflow.Application.Insignias;

public record ListarMinhasInsigniasQuery(long IdUsuario) : IRequest<IEnumerable<InsigniaDto>>;

public class ListarMinhasInsigniasQueryHandler(IInsigniasRepository repository) : IRequestHandler<ListarMinhasInsigniasQuery, IEnumerable<InsigniaDto>>
{
    public async Task<IEnumerable<InsigniaDto>> Handle(ListarMinhasInsigniasQuery request, CancellationToken cancellationToken)
    {
        var valores = await repository.ApurarValoresAsync(request.IdUsuario);
        var devidas = new List<(string, int)>();
        foreach (var insignia in CatalogoInsignias.Todas)
        {
            var nivel = CatalogoInsignias.NivelPara(insignia, valores.GetValueOrDefault(insignia.Chave));
            if (nivel == 0) devidas.Add((insignia.Chave, 0));
            for (var n = 1; n <= nivel; n++) devidas.Add((insignia.Chave, n));
        }
        await repository.ConcederAsync(request.IdUsuario, devidas);

        var concessoes = (await repository.ListarConcessoesAsync(request.IdUsuario)).ToLookup(c => c.Chave);
        return CatalogoInsignias.Todas.Select(i =>
        {
            var minhas = concessoes[i.Chave].OrderByDescending(c => c.Nivel).ToList();
            var conquistada = minhas.Count > 0;
            var valor = valores.GetValueOrDefault(i.Chave);
            var nivel = conquistada ? minhas[0].Nivel : -1;
            var proximo = i.Niveis is { Length: > 0 } n ? n.FirstOrDefault(x => x > valor, n[^1]) : 1;
            var oculta = !conquistada && i.Revelacao == "s";
            var soPista = !conquistada && i.Revelacao == "p";
            return new InsigniaDto(
                i.Chave, oculta ? "???" : i.Nome, i.Raridade, i.Revelacao,
                oculta || soPista ? null : i.Regra, conquistada ? i.Porque : null, soPista ? i.Pista : null, oculta ? "ajuda" : i.Icone,
                i.Niveis, i.Unidade, oculta || soPista ? null : valor, proximo, nivel, conquistada,
                conquistada ? minhas.Min(c => c.ConcedidaEm) : null, minhas.Any(c => c.Nova));
        }).ToList();
    }
}

public record MarcarInsigniasVistasCommand(long IdUsuario) : IRequest;

public class MarcarInsigniasVistasCommandHandler(IInsigniasRepository repository) : IRequestHandler<MarcarInsigniasVistasCommand>
{
    public Task Handle(MarcarInsigniasVistasCommand request, CancellationToken cancellationToken) => repository.MarcarVistasAsync(request.IdUsuario);
}
