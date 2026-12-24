using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Infrastructure.Persistence;
using Chakra.Modules.System.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Configs;

/// <summary>
/// Read-only query returning public platform configurations for client bootstrap.
/// </summary>
public sealed record GetPublicConfigsQuery : IQuery<Result<IReadOnlyDictionary<string, string>>>;

/// <summary>
/// Handles <see cref="GetPublicConfigsQuery"/> with cache-aside lookup.
/// </summary>
public sealed class GetPublicConfigsHandler(SystemDbContext dbContext, ICacheService cacheService)
    : IQueryHandler<GetPublicConfigsQuery, Result<IReadOnlyDictionary<string, string>>>
{
    /// <inheritdoc />
    public async Task<Result<IReadOnlyDictionary<string, string>>> Handle(
        GetPublicConfigsQuery request,
        CancellationToken cancellationToken)
    {
        var map = await cacheService.GetOrSetAsync<IReadOnlyDictionary<string, string>>(
            SystemCacheKeys.PublicConfigs,
            async ct =>
            {
                var rows = await dbContext.SystemConfigs
                    .AsNoTracking()
                    .Where(c => c.IsPublic)
                    .OrderBy(c => c.Key)
                    .Select(c => new { c.Key, c.Value })
                    .ToListAsync(ct);

                return rows.ToDictionary(x => x.Key, x => x.Value, StringComparer.Ordinal);
            },
            TimeSpan.FromMinutes(10),
            cancellationToken);

        return Result.Success(map);
    }
}
