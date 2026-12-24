using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.Modules.Logging.Domain.Entities;
using Chakra.Modules.Logging.Infrastructure.Services;
using Dapper;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Chakra.Modules.Logging.Infrastructure.BackgroundJobs;

/// <summary>
/// Background worker draining <see cref="ChannelAuditLogQueue"/> in batches into <c>logging.audit_logs</c>
/// via Dapper, retrying transient persistence errors briefly and flushing remaining entries gracefully on shutdown.
/// </summary>
public sealed class AuditLogWriterHostedService : BackgroundService
{
    private const int MaxBatchSize = 100;
    private const int MaxPersistenceAttempts = 3;
    private static readonly TimeSpan FlushInterval = TimeSpan.FromSeconds(1);

    private const string InsertSql = """
        INSERT INTO logging.audit_logs (
            trace_id, user_id, username, action, resource, request_payload,
            is_success, error_code, error_message, details, duration_ms, ip_address, occurred_at)
        VALUES (
            @TraceId, @UserId, @Username, @Action, @Resource, @RequestPayload,
            @IsSuccess, @ErrorCode, @ErrorMessage, @Details, @DurationMs, @IpAddress, @OccurredAt);
        """;

    private readonly ChannelAuditLogQueue _queue;
    private readonly IDbConnectionFactory _connectionFactory;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<AuditLogWriterHostedService> _logger;

    /// <summary>
    /// Initializes a new instance of the <see cref="AuditLogWriterHostedService"/> class.
    /// </summary>
    /// <param name="queue">Bounded audit log channel queue.</param>
    /// <param name="connectionFactory">Dapper database connection factory.</param>
    /// <param name="timeProvider">UTC time provider.</param>
    /// <param name="logger">Logger instance.</param>
    public AuditLogWriterHostedService(
        ChannelAuditLogQueue queue,
        IDbConnectionFactory connectionFactory,
        TimeProvider timeProvider,
        ILogger<AuditLogWriterHostedService> logger)
    {
        _queue = queue;
        _connectionFactory = connectionFactory;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(FlushInterval);

        try
        {
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                await DrainQueueAsync(stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Shutdown draining is handled in StopAsync after completing the writer.
        }
    }

    /// <inheritdoc />
    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        _queue.Complete();
        await base.StopAsync(cancellationToken);

        await DrainQueueAsync(cancellationToken);
    }

    internal async Task<int> DrainQueueAsync(CancellationToken cancellationToken)
    {
        var totalWritten = 0;
        var batch = new List<AuditLog>(MaxBatchSize);

        while (_queue.Reader.TryRead(out var entry))
        {
            batch.Add(AuditLog.FromEntry(entry));
            if (batch.Count >= MaxBatchSize)
            {
                totalWritten += await PersistBatchAsync(batch, cancellationToken);
                batch.Clear();
            }
        }

        if (batch.Count > 0)
        {
            totalWritten += await PersistBatchAsync(batch, cancellationToken);
        }

        return totalWritten;
    }

    private async Task<int> PersistBatchAsync(List<AuditLog> batch, CancellationToken cancellationToken)
    {
        for (var attempt = 1; attempt <= MaxPersistenceAttempts; attempt++)
        {
            try
            {
                await using var connection = _connectionFactory.CreateConnection(LoggingModule.ConnectionName);
                await connection.OpenAsync(cancellationToken);
                await using var tx = await connection.BeginTransactionAsync(cancellationToken);

                await connection.ExecuteAsync(
                    new CommandDefinition(InsertSql, batch, tx, cancellationToken: cancellationToken));

                await tx.CommitAsync(cancellationToken);
                return batch.Count;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex) when (attempt < MaxPersistenceAttempts)
            {
                _logger.LogWarning(
                    ex,
                    "Transient error persisting audit log batch (attempt {Attempt}/{MaxAttempts}); retrying.",
                    attempt,
                    MaxPersistenceAttempts);

                await Task.Delay(TimeSpan.FromMilliseconds(100 * attempt), _timeProvider, cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(
                    ex,
                    "Failed to persist audit log batch of {Count} entries after {Attempts} attempts; falling back to per-entry writes to isolate poisoned rows.",
                    batch.Count,
                    MaxPersistenceAttempts);
                return await PersistIndividuallyAsync(batch, cancellationToken);
            }
        }

        return 0;
    }

    private async Task<int> PersistIndividuallyAsync(List<AuditLog> batch, CancellationToken cancellationToken)
    {
        var written = 0;
        foreach (var entry in batch)
        {
            try
            {
                await using var connection = _connectionFactory.CreateConnection(LoggingModule.ConnectionName);
                await connection.OpenAsync(cancellationToken);
                await connection.ExecuteAsync(
                    new CommandDefinition(InsertSql, entry, cancellationToken: cancellationToken));
                written++;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                _logger.LogWarning(
                    "Audit log drain cancelled with {Remaining} entries potentially unpersisted.",
                    batch.Count - written);
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(
                    ex,
                    "Dropped poisoned audit log entry. Fallback summary: {@FallbackEntry}",
                    new { entry.TraceId, entry.Action, entry.UserId, entry.IsSuccess, entry.ErrorCode, entry.OccurredAt });
            }
        }

        return written;
    }
}
