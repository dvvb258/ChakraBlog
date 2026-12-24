using System.Data.Common;
using Chakra.BuildingBlocks.Core.Abstractions;

namespace Chakra.BuildingBlocks.Infrastructure.Data;

/// <summary>
/// PostgreSQL implementation of <see cref="IDbConnectionFactory"/> backed by <see cref="NpgsqlDataSourceRegistry"/>.
/// </summary>
public sealed class NpgsqlConnectionFactory : IDbConnectionFactory
{
    private readonly NpgsqlDataSourceRegistry _registry;

    /// <summary>
    /// Initializes a new instance of the <see cref="NpgsqlConnectionFactory"/> class.
    /// </summary>
    /// <param name="registry">Shared PostgreSQL data source registry.</param>
    public NpgsqlConnectionFactory(NpgsqlDataSourceRegistry registry)
    {
        ArgumentNullException.ThrowIfNull(registry);
        _registry = registry;
    }

    /// <inheritdoc />
    public DbConnection CreateConnection() => CreateConnection(NpgsqlDataSourceRegistry.DefaultConnectionName);

    /// <inheritdoc />
    public DbConnection CreateConnection(string connectionName)
        => _registry.GetRequiredDataSource(connectionName).CreateConnection();
}
