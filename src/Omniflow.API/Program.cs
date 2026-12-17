using System.Text;
using System.Threading.RateLimiting;
using Carter;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.Tokens;
using Omniflow.API.Infra;
using Omniflow.Application;
using Omniflow.Application.Comum;
using Omniflow.Application.Interfaces.Auth;
using Omniflow.Application.Ordens;
using Omniflow.Infrastructure;
using Omniflow.Infrastructure.Data.Base;

var builder = WebApplication.CreateBuilder(args);

if (args.Contains("--migrar"))
{
    var conexao = builder.Configuration.GetConnectionString("Omniflow");
    if (string.IsNullOrWhiteSpace(conexao))
        throw new InvalidOperationException("Configure ConnectionStrings:Omniflow para executar --migrar.");

    int? linhaBase = null;
    string? pastaInformada = null;
    foreach (var arg in args)
    {
        if (arg.StartsWith("--linha-base=", StringComparison.Ordinal))
        {
            if (!int.TryParse(arg["--linha-base=".Length..], out var n) || n < 0)
                throw new InvalidOperationException($"Valor inválido em {arg}.");
            linhaBase = n;
        }
        else if (arg.StartsWith("--pasta=", StringComparison.Ordinal))
        {
            pastaInformada = arg["--pasta=".Length..];
        }
    }

    var aplicadas = await AplicadorMigracoes.AplicarAsync(conexao, AplicadorMigracoes.LocalizarPasta(pastaInformada), linhaBase);
    Console.WriteLine($"Migrações concluídas: {aplicadas} aplicadas.");
    return;
}

var chaveJwt = builder.Configuration["Jwt:Key"] ?? "";
if (Encoding.UTF8.GetByteCount(chaveJwt) < 32)
    throw new InvalidOperationException("Configure Jwt:Key com pelo menos 32 bytes (variável JWT_KEY no Docker).");

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddCarter();
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<TratadorExcecoes>();
builder.Services.AddSingleton<TokenService>();
if (builder.Configuration.GetValue("BackgroundServices:ApuracaoInsignias", builder.Environment.IsProduction()))
    builder.Services.AddHostedService<ApuracaoInsigniasJob>();
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(chaveJwt))
        };
        o.Events = new JwtBearerEvents
        {
            OnTokenValidated = async contexto =>
            {
                var principal = contexto.Principal!;
                if (!long.TryParse(principal.IdUsuarioOuNulo(), out var id)
                    || !Guid.TryParse(principal.FindFirst(TokenService.ClaimCarimbo)?.Value, out var carimbo))
                {
                    contexto.Fail("Sessão encerrada.");
                    return;
                }

                if (!await contexto.HttpContext.RequestServices.GetRequiredService<IAuthRepository>().SessaoValidaAsync(id, carimbo))
                    contexto.Fail("Sessão encerrada.");
            }
        };
    });

var redesConfiaveis = (builder.Configuration["Proxy:RedesConfiaveis"] ?? "")
    .Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    .Select(System.Net.IPNetwork.Parse)
    .ToArray();
if (redesConfiaveis.Length > 0)
    builder.Services.Configure<ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        o.ForwardLimit = 1;
        o.KnownIPNetworks.Clear();
        o.KnownProxies.Clear();
        foreach (var rede in redesConfiaveis)
            o.KnownIPNetworks.Add(rede);
    });

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("login", contexto => RateLimitPartition.GetFixedWindowLimiter(
        contexto.Connection.RemoteIpAddress?.ToString() ?? "",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = builder.Configuration.GetValue("Limites:LoginPorMinuto", 10), Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("publico", contexto => RateLimitPartition.GetFixedWindowLimiter(
        contexto.Connection.RemoteIpAddress?.ToString() ?? "",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("anexo", contexto => RateLimitPartition.GetFixedWindowLimiter(
        contexto.User.IdUsuarioOuNulo() ?? contexto.Connection.RemoteIpAddress?.ToString() ?? "",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = builder.Configuration.GetValue("Limites:AnexosPorHora", 30), Window = TimeSpan.FromHours(1) }));
});
builder.Services.AddSingleton(new ConfiguracaoApp(builder.Configuration["App:UrlFront"]!));
builder.Services.AddSingleton(new ConfiguracaoFornecedor(
    builder.Configuration["Fornecedor:UrlPortal"]!,
    builder.Configuration.GetValue("Fornecedor:ValidadeLinkDias", 7)));

var app = builder.Build();

if (redesConfiaveis.Length > 0)
    app.UseForwardedHeaders();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
    app.MapOpenApi().AllowAnonymous();

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.MapCarter();

app.Run();

public partial class Program;
