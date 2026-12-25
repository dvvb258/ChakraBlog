using System.Globalization;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Options;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Chakra.BuildingBlocks.Web.Constants;
using Chakra.BuildingBlocks.Web.Extensions;
using Chakra.BuildingBlocks.Web.Middleware;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Chakra.ApiHost.Extensions;

/// <summary>
/// Host-level DI extensions for CORS, JWT authentication, rate limiting, and health checks.
/// </summary>
public static class HostServiceCollectionExtensions
{
    /// <summary>
    /// Configures CORS when explicit origins are set in <c>Cors:AllowedOrigins</c>.
    /// </summary>
    public static bool AddHostCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = (configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
            .Where(o => !string.IsNullOrWhiteSpace(o))
            .Select(o => o.Trim())
            .ToArray();

        if (origins.Length == 0)
        {
            return false;
        }

        services.AddCors(options => options.AddDefaultPolicy(policy =>
            policy.WithOrigins(origins)
                .AllowCredentials()
                .AllowAnyMethod()
                .AllowAnyHeader()
                .WithExposedHeaders("Authorization", "Content-Disposition", TraceContextMiddleware.TraceIdHeaderName)));

        return true;
    }

    /// <summary>
    /// Registers JWT Bearer authentication, real-time access validation, unified 401/403 envelopes,
    /// and a fail-closed fallback authorization policy.
    /// </summary>
    public static IServiceCollection AddHostAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<JwtOptions>, JwtOptionsValidator>();

        var jwt = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
        var validation = new JwtOptionsValidator().Validate(Options.DefaultName, jwt);
        if (validation.Failed)
        {
            throw new InvalidOperationException(validation.FailureMessage);
        }

        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Secret));

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = jwt.Issuer,
                    ValidateAudience = true,
                    ValidAudience = jwt.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = signingKey,
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(30),
                };

                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var validator = context.HttpContext.RequestServices.GetRequiredService<IUserAccessValidator>();
                        var userIdRaw = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                        var iatMsRaw = context.Principal?.FindFirstValue("iat_ms");

                        if (!long.TryParse(userIdRaw, out var userId) || userId <= 0 || !long.TryParse(iatMsRaw, out var iatMs))
                        {
                            context.Fail("Invalid token claims.");
                            return;
                        }

                        var isValid = await validator.ValidateAsync(
                            userId,
                            DateTimeOffset.FromUnixTimeMilliseconds(iatMs),
                            context.HttpContext.RequestAborted);

                        if (!isValid)
                        {
                            context.Fail("Token has been revoked or user account is disabled.");
                        }
                    },
                    OnChallenge = async context =>
                    {
                        context.HandleResponse();
                        if (!context.Response.HasStarted)
                        {
                            await context.HttpContext.WriteApiErrorAsync(
                                StatusCodes.Status401Unauthorized,
                                "Authentication is required or token is invalid.",
                                "AUTH.UNAUTHORIZED",
                                cancellationToken: context.HttpContext.RequestAborted);
                        }
                    },
                    OnForbidden = async context =>
                    {
                        if (!context.Response.HasStarted)
                        {
                            await context.HttpContext.WriteApiErrorAsync(
                                StatusCodes.Status403Forbidden,
                                "You do not have permission to access this resource.",
                                "AUTH.FORBIDDEN",
                                cancellationToken: context.HttpContext.RequestAborted);
                        }
                    },
                };
            });

        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

        return services;
    }

    /// <summary>
    /// Registers IP-partitioned rate limiting for authentication endpoints with 429 JSON envelopes.
    /// </summary>
    public static IServiceCollection AddHostRateLimiting(this IServiceCollection services)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, cancellationToken) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    context.HttpContext.Response.Headers.RetryAfter =
                        Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
                }

                await context.HttpContext.WriteApiErrorAsync(
                    StatusCodes.Status429TooManyRequests,
                    "Too many requests. Please slow down and try again later.",
                    "SYSTEM.RATE_LIMITED",
                    cancellationToken: cancellationToken);
            };

            options.AddPolicy(RateLimitPolicies.AuthIpLimit, httpContext =>
                RateLimitPartition.GetFixedWindowLimiter(
                    httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = 10,
                        Window = TimeSpan.FromMinutes(1),
                        QueueLimit = 0,
                    }));
        });

        return services;
    }

    /// <summary>
    /// Registers liveness and PostgreSQL readiness health checks.
    /// </summary>
    public static IServiceCollection AddHostHealthChecks(this IServiceCollection services)
    {
        services.AddHealthChecks()
            .AddCheck("self", () => HealthCheckResult.Healthy(), tags: ["live"])
            .AddCheck<PostgresReadinessHealthCheck>("postgresql", tags: ["ready"]);

        return services;
    }

    private sealed class PostgresReadinessHealthCheck(NpgsqlDataSourceRegistry registry) : IHealthCheck
    {
        public async Task<HealthCheckResult> CheckHealthAsync(
            HealthCheckContext context,
            CancellationToken cancellationToken = default)
        {
            var primary = registry.DefaultDataSource;
            if (primary is null)
            {
                return HealthCheckResult.Unhealthy("PostgreSQL connection string is not configured.");
            }

            try
            {
                await PingAsync(primary, cancellationToken);

                var logging = registry.GetDataSourceOrNull("LoggingConnection");
                if (logging is not null && !ReferenceEquals(logging, primary))
                {
                    await PingAsync(logging, cancellationToken);
                }

                return HealthCheckResult.Healthy();
            }
            catch (Exception ex)
            {
                return HealthCheckResult.Unhealthy("PostgreSQL connectivity check failed.", ex);
            }
        }

        private static async Task PingAsync(Npgsql.NpgsqlDataSource dataSource, CancellationToken cancellationToken)
        {
            await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT 1;";
            await cmd.ExecuteScalarAsync(cancellationToken);
        }
    }
}
