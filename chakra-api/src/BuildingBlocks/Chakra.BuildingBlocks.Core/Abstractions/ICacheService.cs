namespace Chakra.BuildingBlocks.Core.Abstractions;

/// <summary>
/// Pluggable cache abstraction with null-value caching and atomic compare-and-set semantics.
/// Backed by in-process memory by default, and designed so a distributed L2 store (e.g., Redis) can be plugged in later.
/// </summary>
public interface ICacheService
{
    /// <summary>
    /// Retrieves a cached item by key, or returns <c>null</c> / <c>default</c> when absent.
    /// </summary>
    /// <typeparam name="T">Cached value type.</typeparam>
    /// <param name="key">Cache key.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The cached value if present.</returns>
    Task<T?> GetAsync<T>(string key, CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves a cached item or executes <paramref name="factory"/> with stampede protection on cache miss.
    /// Caches <c>null</c> results produced by <paramref name="factory"/> to prevent cache penetration.
    /// </summary>
    /// <typeparam name="T">Cached value type.</typeparam>
    /// <param name="key">Cache key.</param>
    /// <param name="factory">Value factory invoked on miss.</param>
    /// <param name="expiration">Optional absolute/relative expiration duration.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The cached or freshly produced value.</returns>
    Task<T> GetOrSetAsync<T>(
        string key,
        Func<CancellationToken, Task<T>> factory,
        TimeSpan? expiration = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Retrieves a cached item directly from a distributed store when configured (bypassing any process-local L1 cache),
    /// or executes <paramref name="factory"/> on cache miss. Defaults to <see cref="GetOrSetAsync{T}"/> under single-node memory cache.
    /// </summary>
    /// <typeparam name="T">Cached value type.</typeparam>
    /// <param name="key">Cache key.</param>
    /// <param name="factory">Value factory invoked on miss.</param>
    /// <param name="expiration">Optional absolute/relative expiration duration.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns>The cached or freshly produced value.</returns>
    Task<T> GetOrSetDistributedAsync<T>(
        string key,
        Func<CancellationToken, Task<T>> factory,
        TimeSpan? expiration = null,
        CancellationToken cancellationToken = default)
        => GetOrSetAsync(key, factory, expiration, cancellationToken);

    /// <summary>
    /// Stores a value in the cache with an optional expiration duration.
    /// </summary>
    /// <typeparam name="T">Value type.</typeparam>
    /// <param name="key">Cache key.</param>
    /// <param name="value">Value to store.</param>
    /// <param name="expiration">Optional expiration duration.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    Task SetAsync<T>(
        string key,
        T value,
        TimeSpan? expiration = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Atomically stores a value only if the key does not already exist.
    /// </summary>
    /// <typeparam name="T">Value type.</typeparam>
    /// <param name="key">Cache key.</param>
    /// <param name="value">Value to store.</param>
    /// <param name="expiration">Optional expiration duration.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    /// <returns><c>true</c> if the key was absent and set; <c>false</c> if the key already existed.</returns>
    Task<bool> TrySetAsync<T>(
        string key,
        T value,
        TimeSpan? expiration = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Removes a cached entry from the active cache store (and any distributed L2 backplane if configured).
    /// </summary>
    /// <param name="key">Cache key.</param>
    /// <param name="cancellationToken">Cancellation token.</param>
    Task RemoveAsync(string key, CancellationToken cancellationToken = default);
}
