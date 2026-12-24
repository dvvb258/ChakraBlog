using System.Reflection;

namespace Chakra.BuildingBlocks.Core.Abstractions;

/// <summary>
/// Declares embedded SQL migration scripts owned by a module for startup execution via DbUp.
/// </summary>
public interface IModuleMigrationProvider
{
    /// <summary>
    /// Module name (used for logging).
    /// </summary>
    string ModuleName { get; }

    /// <summary>
    /// Target PostgreSQL schema name (for example, <c>system</c> or <c>logging</c>).
    /// </summary>
    string Schema { get; }

    /// <summary>
    /// Execution order (lower runs first).
    /// </summary>
    int Order { get; }

    /// <summary>
    /// Connection string name (defaults to <c>DefaultConnection</c>).
    /// </summary>
    string ConnectionName { get; }

    /// <summary>
    /// Assembly containing embedded <c>.sql</c> migration resources.
    /// </summary>
    Assembly MigrationAssembly { get; }

    /// <summary>
    /// Resource name prefix filter for embedded SQL scripts in <see cref="MigrationAssembly"/>.
    /// </summary>
    string ScriptPrefix { get; }
}
