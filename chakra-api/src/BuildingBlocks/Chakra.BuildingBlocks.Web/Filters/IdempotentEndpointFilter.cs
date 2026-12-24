using System.Security.Cryptography;
using System.Text;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Web.Extensions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;

namespace Chakra.BuildingBlocks.Web.Filters;

/// <summary>
/// Endpoint filter evaluating <c>X-Idempotency-Key</c> atomically against <see cref="ICacheService"/>
/// to prevent duplicate submissions caused by double clicks or network retries.
/// </summary>
public sealed class IdempotentEndpointFilter : IEndpointFilter
{
    /// <summary>
    /// Request header carrying the client-generated idempotency key.
    /// </summary>
    public const string IdempotencyKeyHeader = "X-Idempotency-Key";

    private const int MaxIdempotencyKeyLength = 128;

    private readonly TimeSpan _ttl;

    /// <summary>
    /// Initializes a new instance of the <see cref="IdempotentEndpointFilter"/> class.
    /// </summary>
    /// <param name="ttlSeconds">Lock duration in seconds (default 10s).</param>
    public IdempotentEndpointFilter(int ttlSeconds = 10)
    {
        _ttl = TimeSpan.FromSeconds(Math.Max(1, ttlSeconds));
    }

    /// <inheritdoc />
    public async ValueTask<object?> InvokeAsync(
        EndpointFilterInvocationContext context,
        EndpointFilterDelegate next)
    {
        var (failureResult, lease) = await TryAcquireAsync(context.HttpContext, _ttl);
        if (failureResult is not null)
        {
            return Results.Json(failureResult, statusCode: failureResult.Code);
        }

        try
        {
            var result = await next(context);
            var statusCode = (result as IStatusCodeHttpResult)?.StatusCode ?? context.HttpContext.Response.StatusCode;
            if (lease is not null && ShouldReleaseOnStatus(statusCode))
            {
                await lease.ReleaseAsync();
            }

            return result;
        }
        catch
        {
            if (lease is not null)
            {
                await lease.ReleaseAsync();
            }

            throw;
        }
    }

    internal static async Task<(ApiResult<object?>? Conflict, IdempotencyLease? Lease)> TryAcquireAsync(
        HttpContext httpContext,
        TimeSpan ttl)
    {
        if (!httpContext.Request.Headers.TryGetValue(IdempotencyKeyHeader, out var values))
        {
            return (null, null);
        }

        var key = values.FirstOrDefault()?.Trim();
        if (string.IsNullOrEmpty(key))
        {
            return (null, null);
        }

        if (key.Length > MaxIdempotencyKeyLength || key.Any(c => char.IsControl(c) || char.IsWhiteSpace(c)))
        {
            var invalid = httpContext.CreateApiError(
                StatusCodes.Status400BadRequest,
                $"X-Idempotency-Key must be at most {MaxIdempotencyKeyLength} characters and contain no whitespace or control characters.",
                "SYSTEM.INVALID_IDEMPOTENCY_KEY");

            return (invalid, null);
        }

        var cacheService = httpContext.RequestServices.GetService<ICacheService>();
        if (cacheService is null)
        {
            return (null, null);
        }

        var currentUser = httpContext.RequestServices.GetService<ICurrentUser>();
        var actorScope = currentUser?.IsAuthenticated == true
            ? $"u:{currentUser.UserId}"
            : $"ip:{httpContext.Connection.RemoteIpAddress}";
        var rawComposite = $"{actorScope}:{httpContext.Request.Method}:{httpContext.Request.Path.Value}:{key}";
        var cacheKey = $"idempotency:{Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawComposite)))}";

        var acquired = await cacheService.TrySetAsync(cacheKey, "1", ttl, httpContext.RequestAborted);
        if (!acquired)
        {
            var conflict = httpContext.CreateApiError(
                StatusCodes.Status409Conflict,
                "Duplicate request detected. Please do not resubmit.",
                "SYSTEM.DUPLICATE_REQUEST");

            return (conflict, null);
        }

        return (null, new IdempotencyLease(cacheService, cacheKey));
    }

    internal static bool ShouldReleaseOnStatus(int statusCode) =>
        statusCode >= StatusCodes.Status400BadRequest && statusCode != StatusCodes.Status409Conflict;

    internal sealed class IdempotencyLease
    {
        private readonly ICacheService _cacheService;
        private readonly string _cacheKey;

        public IdempotencyLease(ICacheService cacheService, string cacheKey)
        {
            _cacheService = cacheService;
            _cacheKey = cacheKey;
        }

        public Task ReleaseAsync() => _cacheService.RemoveAsync(_cacheKey, CancellationToken.None);
    }
}
