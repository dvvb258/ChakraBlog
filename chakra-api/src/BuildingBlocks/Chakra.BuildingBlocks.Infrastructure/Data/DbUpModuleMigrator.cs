using Chakra.BuildingBlocks.Core.Abstractions;
using DbUp;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Chakra.BuildingBlocks.Infrastructure.Data;

/// <summary>
/// Executes embedded PostgreSQL SQL migrations per module in dependency order using DbUp,
/// then runs all registered <see cref="IDataSeeder"/> implementations.
/// </summary>
public sealed class DbUpModuleMigrator
{
    private readonly NpgsqlDataSourceRegistry _dataSourceRegistry;
    private readonly IEnumerable<IModuleMigrationProvider> _migrationProviders;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<DbUpModuleMigrator> _logger;

    /// <summary>
    /// Initializes a new instance of the <see cref="DbUpModuleMigrator"/> class.
    /// </summary>
    /// <param name="dataSourceRegistry">PostgreSQL connection registry.</param>
    /// <param name="migrationProviders">Registered module SQL migration providers.</param>
    /// <param name="scopeFactory">Service scope factory for resolving scoped seeders.</param>
    /// <param name="logger">Logger instance.</param>
    public DbUpModuleMigrator(
        NpgsqlDataSourceRegistry dataSourceRegistry,
        IEnumerable<IModuleMigrationProvider> migrationProviders,
        IServiceScopeFactory scopeFactory,
        ILogger<DbUpModuleMigrator> logger)
    {
        _dataSourceRegistry = dataSourceRegistry;
        _migrationProviders = migrationProviders;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    /// <summary>
    /// Runs all pending DbUp SQL migrations in module order and executes registered data seeders.
    /// </summary>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>A task representing the asynchronous operation.</returns>
    public async Task MigrateAndSeedAsync(CancellationToken cancellationToken = default)
    {
        var orderedProviders = _migrationProviders
            .OrderBy(p => p.Order)
            .ThenBy(p => p.ModuleName, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        foreach (var provider in orderedProviders)
        {
            var connectionString = _dataSourceRegistry.GetRequiredConnectionString(provider.ConnectionName);

            await EnsureSchemaExistsAsync(connectionString, provider.Schema, cancellationToken);

            var upgrader = DeployChanges.To
                .PostgresqlDatabase(connectionString)
                .WithScriptsEmbeddedInAssembly(
                    provider.MigrationAssembly,
                    scriptName => scriptName.StartsWith(provider.ScriptPrefix, StringComparison.OrdinalIgnoreCase)
                        && scriptName.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                .JournalToPostgresqlTable(provider.Schema, "schema_versions")
                .WithTransactionPerScript()
                .LogTo(_logger)
                .Build();

            var result = upgrader.PerformUpgrade();
            if (!result.Successful)
            {
                _logger.LogError(
                    result.Error,
                    "DbUp migration failed for module {Module} (schema {Schema}).",
                    provider.ModuleName,
                    provider.Schema);
                throw result.Error ?? new InvalidOperationException(
                    $"DbUp migration failed for module '{provider.ModuleName}'.");
            }

            _logger.LogInformation(
                "DbUp migration completed for module {Module} (schema {Schema}, scripts executed: {Count}).",
                provider.ModuleName,
                provider.Schema,
                result.Scripts.Count());
        }

        await using var scope = _scopeFactory.CreateAsyncScope();
        var seeders = scope.ServiceProvider
            .GetServices<IDataSeeder>()
            .OrderBy(s => s.Order)
            .ToArray();

        foreach (var seeder in seeders)
        {
            await seeder.SeedAsync(cancellationToken);
        }
    }

    private static async Task EnsureSchemaExistsAsync(
        string connectionString,
        string schema,
        CancellationToken cancellationToken)
    {
        await using var conn = new NpgsqlConnection(connectionString);
        await conn.OpenAsync(cancellationToken);
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = $"CREATE SCHEMA IF NOT EXISTS \"{schema.Replace("\"", "\"\"", StringComparison.Ordinal)}\";";
        await cmd.ExecuteNonQueryAsync(cancellationToken);
    }
}
