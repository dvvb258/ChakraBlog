using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Menus;

/// <summary>
/// Administrative hierarchical menu node DTO.
/// </summary>
public sealed record MenuAdminNodeDto(
    long Id,
    string Code,
    long? ParentId,
    string Title,
    MenuType Type,
    string? Path,
    string? Component,
    string? Icon,
    string? PermissionCode,
    int SortOrder,
    bool IsVisible,
    IReadOnlyList<MenuAdminNodeDto> Children);

/// <summary>Query returning the full administrative navigation menu tree.</summary>
public sealed record GetMenuTreeQuery : IQuery<Result<IReadOnlyList<MenuAdminNodeDto>>>;

/// <summary>Handles <see cref="GetMenuTreeQuery"/>.</summary>
public sealed class GetMenuTreeHandler(SystemDbContext dbContext)
    : IQueryHandler<GetMenuTreeQuery, Result<IReadOnlyList<MenuAdminNodeDto>>>
{
    /// <inheritdoc />
    public async Task<Result<IReadOnlyList<MenuAdminNodeDto>>> Handle(
        GetMenuTreeQuery request,
        CancellationToken cancellationToken)
    {
        var all = await dbContext.Menus
            .AsNoTracking()
            .OrderBy(m => m.SortOrder)
            .ThenBy(m => m.Id)
            .ToListAsync(cancellationToken);

        var tree = MenuHierarchyHelper.BuildTree<MenuAdminNodeDto>(
            all,
            static (m, children) => new MenuAdminNodeDto(
                m.Id,
                m.Code,
                m.ParentId,
                m.Title,
                m.Type,
                m.Path,
                m.Component,
                m.Icon,
                m.PermissionCode,
                m.SortOrder,
                m.IsVisible,
                children));

        return Result.Success<IReadOnlyList<MenuAdminNodeDto>>(tree);
    }
}
