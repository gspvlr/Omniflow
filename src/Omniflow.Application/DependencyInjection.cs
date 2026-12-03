using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Omniflow.Application.Auth;
using Omniflow.Application.Behaviors;
using Omniflow.Application.Comum;
using Omniflow.Application.Ordens;
using Omniflow.Application.Permissoes;
using Omniflow.Application.Solicitacoes;
using Omniflow.Application.Usuarios;
using System.Globalization;

namespace Omniflow.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        ValidatorOptions.Global.LanguageManager.Culture = new CultureInfo("pt-BR");
        services.AddMediatR(c =>
        {
            c.RegisterServicesFromAssembly(typeof(DependencyInjection).Assembly);
            c.AddOpenBehavior(typeof(ValidationBehavior<,>));
        });
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly);
        services.AddScoped<AcessoSolicitacao>();
        services.AddScoped<AcessoOrdem>();
        services.AddScoped<LinkSenha>();
        services.AddScoped<AcessoUsuarios>();
        services.AddScoped<AplicadorPermissoes>();
        services.AddScoped<AcessoCadastro>();
        services.AddScoped<Insignias.InsigniasServico>();
        return services;
    }
}
