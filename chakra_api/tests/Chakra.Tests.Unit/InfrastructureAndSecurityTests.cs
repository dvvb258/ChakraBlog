using System.Security.Claims;
using System.Text;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Attributes;
using Chakra.BuildingBlocks.Core.Application.Behaviors;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Constants;
using Chakra.BuildingBlocks.Core.Exceptions;
using Chakra.BuildingBlocks.Infrastructure.Caching;
using Chakra.BuildingBlocks.Infrastructure.Storage;
using Chakra.BuildingBlocks.Web.Authorization;
using Chakra.BuildingBlocks.Web.Filters;
using Chakra.BuildingBlocks.Web.Middleware;
using FluentAssertions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Chakra.Tests.Unit;

public class InfrastructureAndSecurityTests
{
    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }

    private sealed class StubHostEnvironment(string rootPath) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;

        public string ApplicationName { get; set; } = "Chakra.Tests";

        public string ContentRootPath { get; set; } = rootPath;

        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class StubCurrentUser : ICurrentUser
    {
        public long UserId => 42L;

        public string Username => "alice";

        public bool IsAuthenticated => true;
    }

    private sealed class RecordingAuditLogQueue : IAuditLogQueue
    {
        public List<AuditLogEntry> Entries { get; } = [];

        public bool TryEnqueue(AuditLogEntry entry)
        {
            Entries.Add(entry);
            return true;
        }
    }

    private sealed class StubRequestContext : IRequestContext
    {
        public string? TraceId => "trace-req-9";

        public string? Resource => "/api/admin/system/configs/site.name";

        public string? IpAddress => "10.0.0.5";
    }

    private sealed record RegularCommand : ICommand<Result>;

    [SkipAuditLog]
    private sealed record HighFrequencyCommand : ICommand<Result>;

    [Fact]
    public async Task MemoryCacheService_GetOrSet_ShouldInvokeFactoryOnceAndSupportRemove()
    {
        using var memoryCache = new MemoryCache(new MemoryCacheOptions());
        using var cacheService = new MemoryCacheService(memoryCache);

        var calls = 0;
        var first = await cacheService.GetOrSetAsync("k1", _ =>
        {
            Interlocked.Increment(ref calls);
            return Task.FromResult("cached-val");
        });

        var second = await cacheService.GetOrSetAsync("k1", _ =>
        {
            Interlocked.Increment(ref calls);
            return Task.FromResult("other-val");
        });

        first.Should().Be("cached-val");
        second.Should().Be("cached-val");
        calls.Should().Be(1);

        await cacheService.RemoveAsync("k1");
        (await cacheService.GetAsync<string>("k1")).Should().BeNull();
    }

    [Fact]
    public async Task MemoryCacheService_ShouldCacheNullValues_AndEnforceAtomicTrySet()
    {
        using var memoryCache = new MemoryCache(new MemoryCacheOptions());
        using var cacheService = new MemoryCacheService(memoryCache);

        var nullFactoryCalls = 0;
        var first = await cacheService.GetOrSetAsync<string?>("null-key", _ =>
        {
            Interlocked.Increment(ref nullFactoryCalls);
            return Task.FromResult<string?>(null);
        });
        var second = await cacheService.GetOrSetAsync<string?>("null-key", _ =>
        {
            Interlocked.Increment(ref nullFactoryCalls);
            return Task.FromResult<string?>("unexpected");
        });

        first.Should().BeNull();
        second.Should().BeNull();
        nullFactoryCalls.Should().Be(1);

        var attempts = await Task.WhenAll(
            Enumerable.Range(0, 16)
                .Select(_ => cacheService.TrySetAsync("idempotent-key", "1", TimeSpan.FromSeconds(10))));

        attempts.Count(x => x).Should().Be(1);
    }

    [Fact]
    public async Task MemoryCacheService_WithSizeLimit_ShouldRespectEntrySize()
    {
        using var memoryCache = new MemoryCache(new MemoryCacheOptions { SizeLimit = 2 });
        using var cacheService = new MemoryCacheService(memoryCache);

        await cacheService.SetAsync("a", "1");
        await cacheService.SetAsync("b", "2");
        (await cacheService.GetAsync<string>("a")).Should().Be("1");
        (await cacheService.GetAsync<string>("b")).Should().Be("2");
    }

    [Fact]
    public async Task PermissionAuthorizationHandler_ShouldFailClosedWithoutChecker_AndRespectWildcard()
    {
        var currentUser = new StubCurrentUser();
        var requirement = new PermissionRequirement(["system:config:view"]);
        var principal = new ClaimsPrincipal(new ClaimsIdentity(
            [
                new Claim(ClaimTypes.Role, "super_admin"),
                new Claim("permission", "system:config:view"),
            ],
            "Bearer"));

        // Without IPermissionChecker, static claims must NOT authorize access.
        var failClosedHandler = new PermissionAuthorizationHandler(currentUser, permissionChecker: null);
        var failClosedContext = new AuthorizationHandlerContext([requirement], principal, resource: null);
        await failClosedHandler.HandleAsync(failClosedContext);
        failClosedContext.HasSucceeded.Should().BeFalse();

        // With IPermissionChecker returning wildcard, access succeeds.
        var wildcardHandler = new PermissionAuthorizationHandler(
            currentUser,
            new StubPermissionChecker(new HashSet<string>([PermissionMetadata.SuperAdminWildcard])));
        var wildcardContext = new AuthorizationHandlerContext([requirement], principal, resource: null);
        await wildcardHandler.HandleAsync(wildcardContext);
        wildcardContext.HasSucceeded.Should().BeTrue();

        var emptyAttrAct = () => new RequirePermissionAttribute();
        emptyAttrAct.Should().Throw<ArgumentException>();
    }

    private sealed class StubPermissionChecker(IReadOnlySet<string> permissions) : IPermissionChecker
    {
        public Task<IReadOnlySet<string>> GetUserPermissionsAsync(long userId, CancellationToken cancellationToken = default)
            => Task.FromResult(permissions);
    }

    [Fact]
    public async Task LocalFileStorageService_ShouldSaveReadDelete_AndBlockPathTraversal()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), $"chakra-storage-test-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);

        try
        {
            var storage = new LocalFileStorageService(
                new StubHostEnvironment(tempDir),
                Options.Create(new StorageOptions { LocalBasePath = "uploads", MaxFileSizeBytes = 1024 }),
                new FixedTimeProvider(new DateTimeOffset(2026, 12, 10, 2, 0, 0, TimeSpan.Zero)));

            await using var input = new MemoryStream(Encoding.UTF8.GetBytes("hello-chakra"));
            var key = await storage.SaveAsync(input, "Avatar.PNG", "image/png", "avatars");

            key.Should().StartWith("avatars/2026/12/10/");
            key.Should().EndWith(".png");

            await using (var readStream = await storage.OpenReadAsync(key))
            {
                readStream.Should().NotBeNull();
                using var reader = new StreamReader(readStream!);
                (await reader.ReadToEndAsync()).Should().Be("hello-chakra");
            }

            var traversal = async () => await storage.OpenReadAsync("../../etc/passwd");
            await traversal.Should().ThrowAsync<DomainException>()
                .Where(ex => ex.ErrorCode == "STORAGE.INVALID_KEY");

            await using var htmlStream = new MemoryStream(Encoding.UTF8.GetBytes("<script>alert(1)</script>"));
            var unsafeUpload = async () => await storage.SaveAsync(htmlStream, "xss.html", "text/html");
            await unsafeUpload.Should().ThrowAsync<DomainException>()
                .Where(ex => ex.ErrorCode == "STORAGE.UNSUPPORTED_FILE_TYPE");

            await storage.DeleteAsync(key);
            (await storage.OpenReadAsync(key)).Should().BeNull();
        }
        finally
        {
            if (Directory.Exists(tempDir))
            {
                Directory.Delete(tempDir, recursive: true);
            }
        }
    }

    [Fact]
    public async Task IdempotentEndpointFilter_ShouldReleaseOnMinimalApiErrorResult_AndRejectInvalidKeys()
    {
        using var memoryCache = new MemoryCache(new MemoryCacheOptions { SizeLimit = 100 });
        using var cacheService = new MemoryCacheService(memoryCache);
        var services = new ServiceCollection()
            .AddSingleton<ICacheService>(cacheService)
            .AddSingleton<TimeProvider>(TimeProvider.System)
            .BuildServiceProvider();

        var filter = new IdempotentEndpointFilter(ttlSeconds: 30);

        // 1. Oversized X-Idempotency-Key must return 400 Bad Request.
        var badContext = new DefaultHttpContext { RequestServices = services };
        badContext.Request.Method = HttpMethods.Post;
        badContext.Request.Path = "/api/test/orders";
        badContext.Request.Headers[IdempotentEndpointFilter.IdempotencyKeyHeader] = new string('a', 129);
        var badInvocation = new DefaultEndpointFilterInvocationContext(badContext);
        var badResult = await filter.InvokeAsync(badInvocation, _ => ValueTask.FromResult<object?>(Results.Ok()));
        (badResult as IStatusCodeHttpResult)?.StatusCode.Should().Be(StatusCodes.Status400BadRequest);

        // 2. Minimal API 422 IResult must release the lock so retry with same key succeeds.
        var failContext = new DefaultHttpContext { RequestServices = services };
        failContext.Request.Method = HttpMethods.Post;
        failContext.Request.Path = "/api/test/orders";
        failContext.Request.Headers[IdempotentEndpointFilter.IdempotencyKeyHeader] = "req-key-1";
        var failResult = await filter.InvokeAsync(
            new DefaultEndpointFilterInvocationContext(failContext),
            _ => ValueTask.FromResult<object?>(Results.UnprocessableEntity("validation failed")));
        (failResult as IStatusCodeHttpResult)?.StatusCode.Should().Be(StatusCodes.Status422UnprocessableEntity);

        // Retry with the same key must NOT conflict because the 422 released the lock.
        var okContext = new DefaultHttpContext { RequestServices = services };
        okContext.Request.Method = HttpMethods.Post;
        okContext.Request.Path = "/api/test/orders";
        okContext.Request.Headers[IdempotentEndpointFilter.IdempotencyKeyHeader] = "req-key-1";
        var okResult = await filter.InvokeAsync(
            new DefaultEndpointFilterInvocationContext(okContext),
            _ => ValueTask.FromResult<object?>(Results.Ok("created")));
        (okResult as IStatusCodeHttpResult)?.StatusCode.Should().Be(StatusCodes.Status200OK);

        // Duplicate submission after 200 must return 409 Conflict.
        var dupContext = new DefaultHttpContext { RequestServices = services };
        dupContext.Request.Method = HttpMethods.Post;
        dupContext.Request.Path = "/api/test/orders";
        dupContext.Request.Headers[IdempotentEndpointFilter.IdempotencyKeyHeader] = "req-key-1";
        var dupResult = await filter.InvokeAsync(
            new DefaultEndpointFilterInvocationContext(dupContext),
            _ => ValueTask.FromResult<object?>(Results.Ok()));
        (dupResult as IStatusCodeHttpResult)?.StatusCode.Should().Be(StatusCodes.Status409Conflict);
    }

    [Fact]
    public async Task AuditLogBehavior_ShouldRespectSkipAuditLogAttribute()
    {
        var queue = new RecordingAuditLogQueue();
        var timeProvider = new FixedTimeProvider(new DateTimeOffset(2026, 12, 10, 2, 0, 0, TimeSpan.Zero));
        var currentUser = new StubCurrentUser();

        var regularBehavior = new AuditLogBehavior<RegularCommand, Result>(
            currentUser,
            timeProvider,
            queue,
            new StubRequestContext());
        await regularBehavior.Handle(new RegularCommand(), _ => Task.FromResult(Result.Success()), CancellationToken.None);

        var skipBehavior = new AuditLogBehavior<HighFrequencyCommand, Result>(currentUser, timeProvider, queue);
        await skipBehavior.Handle(new HighFrequencyCommand(), _ => Task.FromResult(Result.Success()), CancellationToken.None);

        queue.Entries.Should().ContainSingle();
        queue.Entries[0].ActionName.Should().Be(nameof(RegularCommand));
        queue.Entries[0].Username.Should().Be("alice");
        queue.Entries[0].TraceId.Should().Be("trace-req-9");
        queue.Entries[0].Resource.Should().Be("/api/admin/system/configs/site.name");
        queue.Entries[0].IpAddress.Should().Be("10.0.0.5");
    }

    [Theory]
    [InlineData("valid-trace_01.abc", true)]
    [InlineData("trace;injected=1", false)]
    [InlineData("trace/path", false)]
    [InlineData("trace\"quote", false)]
    public async Task TraceContextMiddleware_ShouldAllowlistTraceIdCharacters(string candidate, bool shouldAccept)
    {
        var middleware = new TraceContextMiddleware(
            _ => Task.CompletedTask,
            TimeProvider.System,
            NullLogger<TraceContextMiddleware>.Instance);

        var context = new DefaultHttpContext { TraceIdentifier = "server-generated-id" };
        context.Request.Headers[TraceContextMiddleware.TraceIdHeaderName] = candidate;

        await middleware.InvokeAsync(context);

        var resolved = context.Items[TraceContextMiddleware.TraceIdItemKey]?.ToString();
        if (shouldAccept)
        {
            resolved.Should().Be(candidate);
        }
        else
        {
            resolved.Should().Be("server-generated-id");
        }
    }
}
