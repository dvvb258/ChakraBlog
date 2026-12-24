using Chakra.BuildingBlocks.Core.Abstractions;
using Dapper;

namespace Chakra.BuildingBlocks.Infrastructure.Data;

/// <summary>
/// Shared helper for executing bounded batched <c>DELETE</c> cleanup loops against PostgreSQL.
/// </summary>
public static class BatchedCleanupHelper
{
    /// <summary>
    /// Repeatedly executes <paramref name="deleteBatchSql"/> until fewer than <paramref name="batchSize"/> rows are deleted.
    /// </summary>
    /// <param name="connectionFactory">Database connection factory.</param>
    /// <param name="deleteBatchSql">Parameterized PostgreSQL <c>DELETE ... LIMIT @batchSize</c> statement.</param>
    /// <param name="parameters">SQL parameters (including <c>batchSize</c>).</param>
    /// <param name="batchSize">Batch size threshold (must be positive).</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <param name="connectionName">Configured connection string name (defaults to <c>DefaultConnection</c>).</param>
    /// <returns>Total deleted row count.</returns>
    public static async Task<int> DeleteInBatchesAsync(
        IDbConnectionFactory connectionFactory,
        string deleteBatchSql,
        object parameters,
        int batchSize,
        CancellationToken cancellationToken,
        string connectionName = NpgsqlDataSourceRegistry.DefaultConnectionName)
    {
        ArgumentNullException.ThrowIfNull(connectionFactory);
        ArgumentException.ThrowIfNullOrWhiteSpace(deleteBatchSql);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(batchSize);

        await using var connection = connectionFactory.CreateConnection(connectionName);
        await connection.OpenAsync(cancellationToken);

        var totalDeleted = 0;
        while (!cancellationToken.IsCancellationRequested)
        {
            var deleted = await connection.ExecuteAsync(
                new CommandDefinition(deleteBatchSql, parameters, cancellationToken: cancellationToken));

            totalDeleted += deleted;
            if (deleted < batchSize)
            {
                break;
            }
        }

        return totalDeleted;
    }
}
