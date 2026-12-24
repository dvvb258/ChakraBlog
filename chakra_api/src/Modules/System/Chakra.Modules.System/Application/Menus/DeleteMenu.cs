using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Menus;

/// <summary>Command to soft-delete a leaf menu node.</summary>
public sealed record DeleteMenuCommand(long MenuId) : ICommand<Result>;

/// <summary>Handles <see cref="DeleteMenuCommand"/>.</summary>
public sealed class DeleteMenuHandler(SystemDbContext dbContext) : ICommandHandler<DeleteMenuCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(DeleteMenuCommand request, CancellationToken cancellationToken)
    {
        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var menu = await dbContext.Menus.FirstOrDefaultAsync(m => m.Id == request.MenuId, cancellationToken);
        if (menu is null)
        {
            return Result.NotFound("SYSTEM.MENU_NOT_FOUND", $"Menu '{request.MenuId}' was not found.");
        }

        var hasChildren = await dbContext.Menus
            .AsNoTracking()
            .AnyAsync(m => m.ParentId == menu.Id, cancellationToken);
        if (hasChildren)
        {
            return Result.Conflict("SYSTEM.MENU_HAS_CHILDREN", "Delete child menus before removing this parent menu.");
        }

        await dbContext.RoleMenus
            .Where(rm => rm.MenuId == menu.Id)
            .ExecuteDeleteAsync(cancellationToken);

        dbContext.Menus.Remove(menu);
        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        return Result.Success();
    }
}
