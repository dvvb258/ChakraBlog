using System.Data.Common;

namespace Chakra.BuildingBlocks.Core.Abstractions;

/// <summary>
/// Database connection factory contract for Dapper and Dapper.Contrib data access.
/// </summary>
public interface IDbConnectionFactory
{
    /// <summary>
    /// Creates a new database connection instance backed by the primary <c>DefaultConnection</c> pool.
    /// </summary>
    /// <returns>An unopened <see cref="DbConnection"/> instance.</returns>
    DbConnection CreateConnection();

    /// <summary>
    /// Creates a new database connection instance for the specified connection string name,
    /// falling back to <c>DefaultConnection</c> when omitted, blank, or identical to <c>DefaultConnection</c>.
    /// </summary>
    /// <param name="connectionName">Configured connection string name.</param>
    /// <returns>An unopened <see cref="DbConnection"/> instance.</returns>
    DbConnection CreateConnection(string connectionName) => CreateConnection();
}
