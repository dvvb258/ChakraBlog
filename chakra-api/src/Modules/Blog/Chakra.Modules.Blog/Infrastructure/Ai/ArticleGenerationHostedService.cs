using Chakra.BuildingBlocks.Core.Abstractions;
using Dapper;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Chakra.Modules.Blog.Infrastructure.Ai;

/// <summary>
/// Periodic background worker for scheduled AI article generation.
/// Coordinates across replicas with a PostgreSQL session advisory lock and tracks daily quotas
/// directly against <c>blog.articles</c> (no Hangfire or Redis required).
/// </summary>
public sealed class ArticleGenerationHostedService(
    IServiceScopeFactory scopeFactory,
    IDbConnectionFactory connectionFactory,
    IOptions<AISettings> aiOptions,
    TimeProvider timeProvider,
    ILogger<ArticleGenerationHostedService> logger) : BackgroundService
{
    // Stable arbitrary 64-bit key scoped to blog AI generation.
    private const long AdvisoryLockId = 8_240_261_001L;

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!aiOptions.Value.AutoGenerateEnabled)
        {
            logger.LogInformation("Blog AI article generation worker is disabled (AISettings:AutoGenerateEnabled = false).");
            return;
        }

        var intervalMinutes = Math.Clamp(aiOptions.Value.IntervalMinutes, 5, 1440);
        logger.LogInformation(
            "Blog AI article generation worker started (interval: {IntervalMinutes} min, max/day: {MaxPerDay}).",
            intervalMinutes,
            aiOptions.Value.MaxArticlesPerDay);

        // Give the host a brief warm-up window before the first attempt.
        try
        {
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            return;
        }

        await TryRunCycleAsync(stoppingToken);

        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(intervalMinutes));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await TryRunCycleAsync(stoppingToken);
        }
    }

    private async Task TryRunCycleAsync(CancellationToken cancellationToken)
    {
        var settings = aiOptions.Value;
        if (!settings.AutoGenerateEnabled || !settings.IsConfigured)
        {
            return;
        }

        await using var lockConnection = connectionFactory.CreateConnection();
        var lockAcquired = false;

        try
        {
            await lockConnection.OpenAsync(cancellationToken);
            lockAcquired = await lockConnection.ExecuteScalarAsync<bool>(
                new CommandDefinition(
                    "SELECT pg_try_advisory_lock(@lockId);",
                    new { lockId = AdvisoryLockId },
                    cancellationToken: cancellationToken));

            if (!lockAcquired)
            {
                logger.LogInformation("Another instance holds the blog AI generation lock; skipping cycle.");
                return;
            }

            var utcNow = timeProvider.GetUtcNow();
            var dayStartUtc = new DateTimeOffset(utcNow.UtcDateTime.Date, TimeSpan.Zero);
            // Count both active and soft-deleted AI articles so deleting today's article does not free up quota.
            var todayCount = await lockConnection.ExecuteScalarAsync<long>(
                new CommandDefinition(
                    """
                    SELECT COUNT(1)
                    FROM blog.articles
                    WHERE source_link IS NOT NULL
                      AND created_at >= @dayStartUtc;
                    """,
                    new { dayStartUtc },
                    cancellationToken: cancellationToken));

            var maxPerDay = Math.Max(1, settings.MaxArticlesPerDay);
            if (todayCount >= maxPerDay)
            {
                logger.LogInformation("Daily AI article quota reached ({Count}/{Max}); skipping.", todayCount, maxPerDay);
                return;
            }

            await using var scope = scopeFactory.CreateAsyncScope();
            var generator = scope.ServiceProvider.GetRequiredService<ArticleGenerationService>();
            await generator.GenerateOneAsync(cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // Host shutdown requested.
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Unexpected error during blog AI article generation cycle.");
        }
        finally
        {
            if (lockAcquired)
            {
                try
                {
                    await lockConnection.ExecuteAsync(
                        new CommandDefinition(
                            "SELECT pg_advisory_unlock(@lockId);",
                            new { lockId = AdvisoryLockId }));
                }
                catch (Exception ex)
                {
                    logger.LogWarning(ex, "Failed to release blog AI generation advisory lock.");
                }
            }
        }
    }
}
