using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Pagination;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Chakra.Modules.System.Contracts;
using Chakra.Modules.System.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Configs;

/// <summary>
/// Paginated query for administrative system configuration entries.
/// </summary>
/// <param name="Group">Optional group filter.</param>
/// <param name="Keyword">Optional keyword filter.</param>
/// <param name="PageIndex">1-based page index.</param>
/// <param name="PageSize">Page size (1..100).</param>
public sealed record GetSystemConfigsQuery(
    string? Group = null,
    string? Keyword = null,
    int PageIndex = 1,
    int PageSize = 20) : IQuery<Result<PagedResult<SystemConfigDto>>>;

/// <summary>
/// Validator for <see cref="GetSystemConfigsQuery"/>.
/// </summary>
public sealed class GetSystemConfigsQueryValidator : AbstractValidator<GetSystemConfigsQuery>
{
    /// <summary>
    /// Initializes a new instance of the <see cref="GetSystemConfigsQueryValidator"/> class.
    /// </summary>
    public GetSystemConfigsQueryValidator()
    {
        RuleFor(x => x.PageIndex).InclusiveBetween(1, 10000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

/// <summary>
/// Handles <see cref="GetSystemConfigsQuery"/> using EF Core LINQ against <c>system.system_configs</c>.
/// </summary>
public sealed class GetSystemConfigsHandler(SystemDbContext dbContext)
    : IQueryHandler<GetSystemConfigsQuery, Result<PagedResult<SystemConfigDto>>>
{
    /// <inheritdoc />
    public async Task<Result<PagedResult<SystemConfigDto>>> Handle(
        GetSystemConfigsQuery request,
        CancellationToken cancellationToken)
    {
        var query = dbContext.SystemConfigs.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(request.Group))
        {
            var group = request.Group.Trim();
            query = query.Where(c => c.Group == group);
        }

        if (!string.IsNullOrWhiteSpace(request.Keyword))
        {
            var pattern = SqlLikeHelper.WrapContainsPattern(request.Keyword);
            query = query.Where(c =>
                EF.Functions.ILike(c.Key, pattern, "\\")
                || (c.Description != null && EF.Functions.ILike(c.Description, pattern, "\\")));
        }

        var total = await query.LongCountAsync(cancellationToken);
        var items = await query
            .OrderBy(c => c.Group)
            .ThenBy(c => c.Key)
            .Skip((request.PageIndex - 1) * request.PageSize)
            .Take(request.PageSize)
            .Select(c => new SystemConfigDto(
                c.Id,
                c.Key,
                c.Value,
                c.Group,
                c.Description,
                c.IsPublic,
                c.Version,
                c.UpdatedAt))
            .ToListAsync(cancellationToken);

        return Result.Success(new PagedResult<SystemConfigDto>
        {
            Items = items,
            Total = total,
            PageIndex = request.PageIndex,
            PageSize = request.PageSize,
        });
    }
}
