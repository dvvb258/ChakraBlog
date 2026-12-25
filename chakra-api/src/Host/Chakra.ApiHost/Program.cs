using Chakra.ApiHost.Extensions;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Behaviors;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Chakra.BuildingBlocks.Infrastructure.Extensions;
using Chakra.BuildingBlocks.Reporting.Extensions;
using Chakra.BuildingBlocks.Web.Extensions;
using Chakra.BuildingBlocks.Web.Middleware;
using Chakra.BuildingBlocks.Web.Modularity;
using Chakra.BuildingBlocks.Web.OpenApi;
using Chakra.Modules.Blog;
using Chakra.Modules.Logging;
using Chakra.Modules.System;
using FluentValidation;
using MediatR;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Scalar.AspNetCore;
using Serilog;
using Serilog.Events;

namespace Chakra.ApiHost;

/// <summary>
/// Application composition root and HTTP pipeline entry point.
/// </summary>
public class Program
{
    /// <summary>
    /// Starts the API host, or runs DbUp migrations/seeding and exits when <c>--migrate-only</c> is passed.
    /// </summary>
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);
        var migrateOnly = args.Contains("--migrate-only", StringComparer.OrdinalIgnoreCase);

        builder.Host.UseSerilog((context, services, config) => config
            .ReadFrom.Configuration(context.Configuration)
            .ReadFrom.Services(services)
            .Enrich.FromLogContext()
            .Enrich.WithEnvironmentName()
            .WriteTo.Console());

        // Explicit module list; add new business modules here in dependency order.
        IWebChakraModule[] modules = [new SystemModule(), new LoggingModule(), new BlogModule()];
        builder.Services.AddSingleton<IModuleCatalog>(new ModuleCatalog(modules));

        builder.Services.AddBuildingBlocksInfrastructure(builder.Configuration);
        builder.Services.AddBuildingBlocksReporting();
        builder.Services.AddBuildingBlocksWeb();

        var corsEnabled = false;
        if (!migrateOnly)
        {
            builder.Services.Configure<ForwardedHeadersOptions>(options =>
                ChakraForwardedHeadersExtensions.Configure(options, builder.Configuration));

            corsEnabled = builder.Services.AddHostCors(builder.Configuration);
            builder.Services.AddHostRateLimiting();
            builder.Services.AddHostAuthentication(builder.Configuration);
            builder.Services.AddHostHealthChecks();

            var mvc = builder.Services.AddControllers();
            foreach (var module in modules)
            {
                if (module.ControllerAssembly is not null)
                {
                    mvc.AddApplicationPart(module.ControllerAssembly);
                }
            }

            builder.Services.Configure<RouteOptions>(options => options.LowercaseUrls = true);
            builder.Services.AddOpenApi(options =>
                options.AddDocumentTransformer<BearerSecurityDocumentTransformer>());
        }

        var applicationAssemblies = modules
            .SelectMany(m => m.ApplicationAssemblies)
            .Distinct()
            .ToArray();

        // Keep built-in FluentValidation messages in English regardless of OS culture.
        ValidatorOptions.Global.LanguageManager.Enabled = false;
        builder.Services.AddValidatorsFromAssemblies(applicationAssemblies, includeInternalTypes: true);
        builder.Services.AddMediatR(cfg =>
        {
            cfg.RegisterServicesFromAssemblies(applicationAssemblies);
            cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));
            cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(AuditLogBehavior<,>));
        });

        foreach (var module in modules)
        {
            module.ConfigureServices(builder.Services, builder.Configuration);
        }

        await using var app = builder.Build();

        if (migrateOnly || app.Configuration.GetValue<bool>("Database:AutoMigrate"))
        {
            await app.Services.GetRequiredService<DbUpModuleMigrator>().MigrateAndSeedAsync();
        }

        if (migrateOnly)
        {
            return;
        }

        app.UseForwardedHeaders();
        app.UseMiddleware<TraceContextMiddleware>();

        if (corsEnabled)
        {
            app.UseCors();
        }

        app.UseMiddleware<SecurityHeadersMiddleware>();
        app.UseSerilogRequestLogging(options =>
            options.GetLevel = (ctx, _, ex) =>
                ex is not null || ctx.Response.StatusCode >= 500 ? LogEventLevel.Error
                : ctx.Request.Path.StartsWithSegments("/health", StringComparison.OrdinalIgnoreCase) ? LogEventLevel.Verbose
                : LogEventLevel.Information);

        app.UseExceptionHandler();
        app.UseChakraStatusCodePages();
        app.UseAuthentication();
        app.UseRateLimiter();
        app.UseAuthorization();

        if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("OpenApi:Enabled"))
        {
            app.MapOpenApi().AllowAnonymous();
            app.MapScalarApiReference(options => options.Title = "ChakraCore API Reference").AllowAnonymous();
        }

        app.MapControllers();
        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = r => r.Tags.Contains("live") }).AllowAnonymous();
        app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = r => r.Tags.Contains("ready") }).AllowAnonymous();

        await app.RunAsync();
    }
}
