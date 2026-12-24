using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Chakra.Modules.System.Infrastructure.BackgroundJobs;

/// <summary>
/// Periodic retention cleanup job removing expired and long-revoked tokens from <c>system.refresh_tokens</c>
/// in bounded batches.
/// </summary>
public sealed class RefreshTokenCleanupHostedService : BackgroundService
{
    private const int DeleteBatchSize = 5000;
    private static readonly TimeSpan CleanupInterval = TimeSpan.FromHours(6);

    private readonly IDbConnectionFactory _connectionFactory;
    private readonly TimeProvider _timeProvider;
    private readonly int _revokedRetentionDays;
    private readonly ILogger<RefreshTokenCleanupHostedService> _logger;

    /// <summary>
    /// Initializes a new instance of the <see cref="RefreshTokenCleanupHostedService"/> class.
    /// </summary>
    /// <param name="connectionFactory">Dapper connection factory.</param>
    /// <param name="timeProvider">UTC time provider.</param>
    /// <param name="configuration">Application configuration.</param>
    /// <param name="logger">Logger instance.</param>
    public RefreshTokenCleanupHostedService(
        IDbConnectionFactory connectionFactory,
        TimeProvider timeProvider,
        IConfiguration configuration,
        ILogger<RefreshTokenCleanupHostedService> logger)
    {
        _connectionFactory = connectionFactory;
        _timeProvider = timeProvider;
        _revokedRetentionDays = Math.Max(1, configuration.GetValue("Identity:RefreshTokenRevokedRetentionDays", 7));
        _logger = logger;
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await RunSafeCleanupAsync(stoppingToken);

        using var timer = new PeriodicTimer(CleanupInterval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await RunSafeCleanupAsync(stoppingToken);
        }
    }

    internal async Task<int> CleanupOnceAsync(CancellationToken cancellationToken)
    {
        var utcNow = _timeProvider.GetUtcNow();
        var revokedCutoffUtc = utcNow.AddDays(-_revokedRetentionDays);

        const string sql = """
            DELETE FROM system.refresh_tokens
            WHERE ctid IN (
                SELECT ctid
                FROM system.refresh_tokens
                WHERE expires_at < @utcNow
                   OR (revoked_at IS NOT NULL AND revoked_at < @revokedCutoffUtc)
                LIMIT @batchSize
            );
            """;

        var totalDeleted = await BatchedCleanupHelper.DeleteInBatchesAsync(
            _connectionFactory,
            sql,
            new { utcNow, revokedCutoffUtc, batchSize = DeleteBatchSize },
            DeleteBatchSize,
            cancellationToken);

        if (totalDeleted > 0)
        {
            _logger.LogInformation(
                "Cleaned up {DeletedCount} expired or revoked refresh tokens.",
                totalDeleted);
        }

        return totalDeleted;
    }

    private async Task RunSafeCleanupAsync(CancellationToken stoppingToken)
    {
        try
        {
            await CleanupOnceAsync(stoppingToken);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Graceful shutdown.
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Refresh token retention cleanup failed.");
        }
    }
}
