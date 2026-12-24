using System.Reflection;
using Chakra.BuildingBlocks.Core.Abstractions;

namespace Chakra.Modules.Logging.Infrastructure.Persistence;

/// <summary>
/// Declares embedded PostgreSQL migration scripts for the Logging module.
/// </summary>
public sealed class LoggingMigrationProvider : IModuleMigrationProvider
{
    /// <inheritdoc />
    public string ModuleName => "Logging";

    /// <inheritdoc />
    public string Schema => "logging";

    /// <inheritdoc />
    public int Order => 20;

    /// <inheritdoc />
    public string ConnectionName => LoggingModule.ConnectionName;

    /// <inheritdoc />
    public Assembly MigrationAssembly => typeof(LoggingMigrationProvider).Assembly;

    /// <inheritdoc />
    public string ScriptPrefix => "Chakra.Modules.Logging.Infrastructure.Persistence.Migrations.";
}
