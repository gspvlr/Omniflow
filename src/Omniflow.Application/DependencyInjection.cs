using System.Globalization;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Omniflow.Application.Behaviors;
using Omniflow.Application.Ordens;
using Omniflow.Application.Solicitacoes;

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
        return services;
    }
}
