using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Chakra.Modules.Logging.Infrastructure.Services;
using FluentAssertions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Chakra.Tests.Unit;

public class InfrastructureAndLoggingTests
{
    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }

    [Fact]
    public void ChannelAuditLogQueue_ShouldEnqueueUpToCapacity_AndDropWhenFull()
    {
        var fixedTime = new FixedTimeProvider(new DateTimeOffset(2026, 12, 10, 3, 0, 0, TimeSpan.Zero));
        var queue = new ChannelAuditLogQueue(fixedTime, NullLogger<ChannelAuditLogQueue>.Instance, capacity: 16);

        for (var i = 0; i < 16; i++)
        {
            queue.TryEnqueue(new AuditLogEntry(
                ActionName: $"Cmd{i}",
                UserId: 1001L,
                Username: "admin",
                IsSuccess: true,
                ErrorCode: null,
                DurationMs: 12,
                OccurredAt: fixedTime.GetUtcNow(),
                TraceId: $"trace-{i}",
                Resource: "/api/test",
                IpAddress: "127.0.0.1")).Should().BeTrue();
        }

        // Queue capacity is 16 -> 17th item must drop non-blockingly.
        queue.TryEnqueue(new AuditLogEntry(
            ActionName: "OverflowCmd",
            UserId: null,
            Username: null,
            IsSuccess: false,
            ErrorCode: "ERR",
            DurationMs: 1,
            OccurredAt: fixedTime.GetUtcNow())).Should().BeFalse();
    }

    [Fact]
    public void SqlLikeHelper_ShouldEscapeWildcards()
    {
        SqlLikeHelper.WrapContainsPattern(@" 100%_test\a ").Should().Be(@"%100\%\_test\\a%");
    }

    [Fact]
    public async Task NpgsqlDataSourceRegistry_ShouldReuseDefaultPool_WhenOptionalConnectionOmittedOrIdentical()
    {
        const string defaultConn = "Host=localhost;Port=5432;Database=chakracore;Username=postgres;Password=postgres;";

        var omittedConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = defaultConn,
            })
            .Build();

        await using var omittedRegistry = new NpgsqlDataSourceRegistry(omittedConfig);
        omittedRegistry.GetRequiredDataSource("LoggingConnection")
            .Should().BeSameAs(omittedRegistry.DefaultDataSource);

        var identicalConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = defaultConn,
                ["ConnectionStrings:LoggingConnection"] = $"  {defaultConn}  ",
            })
            .Build();

        await using var identicalRegistry = new NpgsqlDataSourceRegistry(identicalConfig);
        identicalRegistry.GetRequiredDataSource("LoggingConnection")
            .Should().BeSameAs(identicalRegistry.DefaultDataSource);
    }

    [Fact]
    public async Task NpgsqlDataSourceRegistry_ShouldCreateSeparatePool_WhenDistinctConnectionConfigured()
    {
        const string defaultConn = "Host=localhost;Port=5432;Database=chakracore;Username=postgres;Password=postgres;";
        const string logConn = "Host=localhost;Port=5432;Database=chakracore_logs;Username=postgres;Password=postgres;";

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = defaultConn,
                ["ConnectionStrings:LoggingConnection"] = logConn,
            })
            .Build();

        await using var registry = new NpgsqlDataSourceRegistry(config);
        var defaultDs = registry.GetRequiredDataSource();
        var logDs = registry.GetRequiredDataSource("LoggingConnection");

        logDs.Should().NotBeSameAs(defaultDs);
        registry.GetRequiredDataSource("LoggingConnection").Should().BeSameAs(logDs);

        var factory = new NpgsqlConnectionFactory(registry);
        await using var defaultConnObj = factory.CreateConnection();
        await using var logConnObj = factory.CreateConnection("LoggingConnection");

        defaultConnObj.ConnectionString.Should().Contain("chakracore");
        logConnObj.ConnectionString.Should().Contain("chakracore_logs");
    }
}
