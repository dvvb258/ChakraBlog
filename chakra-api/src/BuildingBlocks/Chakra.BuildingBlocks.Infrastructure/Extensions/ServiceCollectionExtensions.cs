using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Infrastructure.Caching;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Chakra.BuildingBlocks.Infrastructure.Persistence;
using Chakra.BuildingBlocks.Infrastructure.Storage;
using Dapper;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Chakra.BuildingBlocks.Infrastructure.Extensions;

/// <summary>
/// Dependency injection extensions for PostgreSQL Dapper/DbUp data access, caching, and local storage.
/// </summary>
public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Registers PostgreSQL connection pooling, Dapper configuration, DbUp migration runner,
    /// <see cref="ICacheService"/> (in-memory default), and <see cref="IStorageService"/> (local filesystem default).
    /// </summary>
    /// <param name="services">Service collection.</param>
    /// <param name="configuration">Application configuration.</param>
    /// <returns>The updated service collection.</returns>
    public static IServiceCollection AddBuildingBlocksInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        DefaultTypeMap.MatchNamesWithUnderscores = true;

        services.TryAddSingleton(TimeProvider.System);
        services.AddMemoryCache(options =>
        {
            options.SizeLimit ??= 50_000;
        });

        services.AddOptions<StorageOptions>()
            .Bind(configuration.GetSection(StorageOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.TryAddSingleton<NpgsqlDataSourceRegistry>();
        services.TryAddSingleton<IDbConnectionFactory, NpgsqlConnectionFactory>();
        services.TryAddSingleton<DbUpModuleMigrator>();
        services.TryAddScoped<AuditSaveChangesInterceptor>();

        services.TryAddSingleton<ICacheService, MemoryCacheService>();
        services.TryAddSingleton<IStorageService, LocalFileStorageService>();

        return services;
    }

    /// <summary>
    /// Registers a module-scoped EF Core <typeparamref name="TContext"/> backed by the shared
    /// <see cref="NpgsqlDataSourceRegistry"/> connection pool, snake_case naming, and <see cref="AuditSaveChangesInterceptor"/>.
    /// </summary>
    /// <typeparam name="TContext">Module <see cref="DbContext"/> type.</typeparam>
    /// <param name="services">Service collection.</param>
    /// <param name="connectionName">Optional connection string name (defaults to <c>DefaultConnection</c>).</param>
    /// <returns>The updated service collection.</returns>
    public static IServiceCollection AddChakraDbContext<TContext>(
        this IServiceCollection services,
        string? connectionName = NpgsqlDataSourceRegistry.DefaultConnectionName)
        where TContext : DbContext
    {
        ArgumentNullException.ThrowIfNull(services);

        services.AddDbContext<TContext>((sp, options) =>
        {
            var registry = sp.GetRequiredService<NpgsqlDataSourceRegistry>();
            var dataSource = registry.GetRequiredDataSource(connectionName);
            var interceptor = sp.GetRequiredService<AuditSaveChangesInterceptor>();

            options.UseNpgsql(dataSource)
                .UseSnakeCaseNamingConvention()
                .AddInterceptors(interceptor);
        });

        return services;
    }
}
