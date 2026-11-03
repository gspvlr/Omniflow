using Dapper;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Auth;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Infrastructure.Data.Aprovacoes;
using Omniflow.Infrastructure.Data.Ordens;
using Omniflow.Infrastructure.Services;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Infrastructure.Data.Cotacoes;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Infrastructure.Data.Auth;
using Omniflow.Infrastructure.Data.Geral;
using Omniflow.Infrastructure.Data.Solicitacoes;

namespace Omniflow.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        DefaultTypeMap.MatchNamesWithUnderscores = true;
        services.AddSingleton(NpgsqlDataSource.Create(configuration.GetConnectionString("Omniflow")!));
        services.AddScoped<IGeralRepository, GeralRepository>();
        services.AddScoped<IAuthRepository, AuthRepository>();
        services.AddScoped<ISolicitacoesRepository, SolicitacoesRepository>();
        services.AddScoped<ICotacoesRepository, CotacoesRepository>();
        services.AddScoped<IAprovacoesRepository, AprovacoesRepository>();
        services.AddScoped<IOrdensRepository, OrdensRepository>();
        services.AddScoped<IEmailService, SmtpEmailService>();
        return services;
    }
}
