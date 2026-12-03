using System.Text;
using System.Threading.RateLimiting;
using Carter;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.Tokens;
using Omniflow.API.Infra;
using Omniflow.Application;
using Omniflow.Application.Comum;
using Omniflow.Application.Interfaces.Auth;
using Omniflow.Application.Ordens;
using Omniflow.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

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
if (builder.Configuration.GetValue("BackgroundServices:ApuracaoInsignias", true)) builder.Services.AddHostedService<ApuracaoInsigniasJob>();
builder.Services.AddAuthorization();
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
if (builder.Configuration.GetValue("Proxy:Confiavel", false))
    builder.Services.Configure<ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        o.KnownIPNetworks.Clear();
        o.KnownProxies.Clear();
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
});
builder.Services.AddSingleton(new ConfiguracaoApp(builder.Configuration["App:UrlFront"]!));
builder.Services.AddSingleton(new ConfiguracaoFornecedor(
    builder.Configuration["Fornecedor:UrlPortal"]!,
    builder.Configuration.GetValue("Fornecedor:ValidadeLinkDias", 7)));

var app = builder.Build();

if (app.Configuration.GetValue("Proxy:Confiavel", false))
    app.UseForwardedHeaders();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
    app.MapOpenApi();

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapCarter();

app.Run();

public partial class Program;
