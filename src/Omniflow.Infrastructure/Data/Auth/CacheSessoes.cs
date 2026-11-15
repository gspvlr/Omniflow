using System.Collections.Concurrent;

namespace Omniflow.Infrastructure.Data.Auth;

public class CacheSessoes
{
    private static readonly TimeSpan Validade = TimeSpan.FromSeconds(30);
    private readonly ConcurrentDictionary<long, (Guid? Carimbo, DateTime Ate)> sessoes = new();

    public bool TentarObter(long idUsuario, out Guid? carimbo)
    {
        if (sessoes.TryGetValue(idUsuario, out var item) && item.Ate > DateTime.UtcNow)
        {
            carimbo = item.Carimbo;
            return true;
        }

        carimbo = null;
        return false;
    }

    public void Guardar(long idUsuario, Guid? carimbo) => sessoes[idUsuario] = (carimbo, DateTime.UtcNow.Add(Validade));

    public void Esquecer(long idUsuario) => sessoes.TryRemove(idUsuario, out _);
}
