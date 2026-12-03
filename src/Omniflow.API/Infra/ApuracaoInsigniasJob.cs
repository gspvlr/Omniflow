using Omniflow.Application.Interfaces.Insignias;

namespace Omniflow.API.Infra;

public class ApuracaoInsigniasJob(IServiceScopeFactory escopos, ILogger<ApuracaoInsigniasJob> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken parar)
    {
        while (!parar.IsCancellationRequested)
        {
            var agora = DateTime.Now;
            var proxima = agora.Date.AddHours(5);
            if (proxima <= agora) proxima = proxima.AddDays(1);
            await Task.Delay(proxima - agora, parar);
            try
            {
                await using var escopo = escopos.CreateAsyncScope();
                var novas = await escopo.ServiceProvider.GetRequiredService<IInsigniasRepository>().Apurar();
                log.LogInformation("Apuração das insígnias concedeu {Novas} insígnias.", novas);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                log.LogError(e, "Falha na apuração diária das insígnias.");
            }
        }
    }
}
