using Dapper;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Omniflow.Application.Interfaces.Alcadas;
using Omniflow.Application.Interfaces.Aprovacoes;
using Omniflow.Application.Interfaces.Auth;
using Omniflow.Application.Interfaces.Chat;
using Omniflow.Application.Interfaces.Cotacoes;
using Omniflow.Application.Interfaces.Departamentos;
using Omniflow.Application.Interfaces.Filiais;
using Omniflow.Application.Interfaces.Fornecedores;
using Omniflow.Application.Interfaces.Geral;
using Omniflow.Application.Interfaces.Painel;
using Omniflow.Application.Interfaces.Organograma;
using Omniflow.Application.Interfaces.Insignias;
using Omniflow.Application.Interfaces.Notificacoes;
using Omniflow.Application.Interfaces.Inicio;
using Omniflow.Application.Interfaces.Ordens;
using Omniflow.Application.Interfaces.Perfil;
using Omniflow.Application.Interfaces.Permissoes;
using Omniflow.Application.Interfaces.Preferencias;
using Omniflow.Application.Interfaces.Solicitacoes;
using Omniflow.Application.Interfaces.Tarefas;
using Omniflow.Application.Interfaces.Usuarios;
using Omniflow.Infrastructure.Data.Alcadas;
using Omniflow.Infrastructure.Data.Aprovacoes;
using Omniflow.Infrastructure.Data.Auth;
using Omniflow.Infrastructure.Data.Chat;
using Omniflow.Infrastructure.Data.Cotacoes;
using Omniflow.Infrastructure.Data.Departamentos;
using Omniflow.Infrastructure.Data.Filiais;
using Omniflow.Infrastructure.Data.Fornecedores;
using Omniflow.Infrastructure.Data.Geral;
using Omniflow.Infrastructure.Data.Painel;
using Omniflow.Infrastructure.Data.Organograma;
using Omniflow.Infrastructure.Data.Insignias;
using Omniflow.Infrastructure.Data.Notificacoes;
using Omniflow.Infrastructure.Data.Inicio;
using Omniflow.Infrastructure.Data.Ordens;
using Omniflow.Infrastructure.Data.Perfil;
using Omniflow.Infrastructure.Data.Permissoes;
using Omniflow.Infrastructure.Data.Preferencias;
using Omniflow.Infrastructure.Data.Solicitacoes;
using Omniflow.Infrastructure.Data.Tarefas;
using Omniflow.Infrastructure.Data.Usuarios;
using Omniflow.Infrastructure.Services;

namespace Omniflow.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        DefaultTypeMap.MatchNamesWithUnderscores = true;
        services.AddSingleton(NpgsqlDataSource.Create(configuration.GetConnectionString("Omniflow")!));
        services.AddScoped<IGeralRepository, GeralRepository>();
        services.AddScoped<IPermissoesRepository, PermissoesRepository>();
        services.AddSingleton<CacheSessoes>();
        services.AddScoped<IAuthRepository, AuthRepository>();
        services.AddScoped<ISolicitacoesRepository, SolicitacoesRepository>();
        services.AddScoped<IConversasRepository, ConversasRepository>();
        services.AddScoped<IChatRepository, ChatRepository>();
        services.AddScoped<ICotacoesRepository, CotacoesRepository>();
        services.AddScoped<IAprovacoesRepository, AprovacoesRepository>();
        services.AddScoped<IOrdensRepository, OrdensRepository>();
        services.AddScoped<IUsuariosRepository, UsuariosRepository>();
        services.AddScoped<IDepartamentosRepository, DepartamentosRepository>();
        services.AddScoped<IFiliaisRepository, FiliaisRepository>();
        services.AddScoped<IFornecedoresRepository, FornecedoresRepository>();
        services.AddScoped<IAlcadasRepository, AlcadasRepository>();
        services.AddScoped<IInicioRepository, InicioRepository>();
        services.AddScoped<IPainelRepository, PainelRepository>();
        services.AddScoped<IOrganogramaRepository, OrganogramaRepository>();
        services.AddScoped<IInsigniasRepository, InsigniasRepository>();
        services.AddScoped<INotificacoesRepository, NotificacoesRepository>();
        services.AddScoped<ITarefasRepository, TarefasRepository>();
        services.AddScoped<IPreferenciasRepository, PreferenciasRepository>();
        services.AddScoped<IPerfilRepository, PerfilRepository>();
        services.AddScoped<IEmailService, SmtpEmailService>();
        return services;
    }
}
