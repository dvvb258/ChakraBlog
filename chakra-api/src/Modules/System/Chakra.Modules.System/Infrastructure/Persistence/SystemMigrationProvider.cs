using System.Reflection;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Infrastructure.Data;

namespace Chakra.Modules.System.Infrastructure.Persistence;

/// <summary>
/// Declares embedded PostgreSQL migration scripts for the System module.
/// </summary>
public sealed class SystemMigrationProvider : IModuleMigrationProvider
{
    /// <inheritdoc />
    public string ModuleName => "System";

    /// <inheritdoc />
    public string Schema => "system";

    /// <inheritdoc />
    public int Order => 10;

    /// <inheritdoc />
    public string ConnectionName => NpgsqlDataSourceRegistry.DefaultConnectionName;

    /// <inheritdoc />
    public Assembly MigrationAssembly => typeof(SystemMigrationProvider).Assembly;

    /// <inheritdoc />
    public string ScriptPrefix => "Chakra.Modules.System.Infrastructure.Persistence.Migrations.";
}
