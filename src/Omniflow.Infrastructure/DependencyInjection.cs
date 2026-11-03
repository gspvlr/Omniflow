using Dapper;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Infrastructure.Data.Geral;

namespace Omniflow.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        DefaultTypeMap.MatchNamesWithUnderscores = true;
        services.AddSingleton(NpgsqlDataSource.Create(configuration.GetConnectionString("Omniflow")!));
        services.AddScoped<IGeralRepository, GeralRepository>();
        return services;
    }
}
