using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Infrastructure.Persistence;
using Chakra.Modules.System.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Roles;

/// <summary>Command to soft-delete a custom role.</summary>
public sealed record DeleteRoleCommand(long RoleId) : ICommand<Result>;

/// <summary>Handles <see cref="DeleteRoleCommand"/>.</summary>
public sealed class DeleteRoleHandler(
    SystemDbContext dbContext,
    ICurrentUser currentUser,
    IPermissionChecker permissionChecker,
    ICacheService cacheService) : ICommandHandler<DeleteRoleCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(DeleteRoleCommand request, CancellationToken cancellationToken)
    {
        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var role = await dbContext.Roles.FirstOrDefaultAsync(r => r.Id == request.RoleId, cancellationToken);
        if (role is null)
        {
            return Result.NotFound("SYSTEM.ROLE_NOT_FOUND", $"Role '{request.RoleId}' was not found.");
        }

        if (role.IsSystem)
        {
            return Result.Failure("SYSTEM.SYSTEM_ROLE_LOCKED", "Built-in system roles cannot be deleted.");
        }

        var callerPerms = await IdentityAuthorityGuard.GetCallerPermissionsAsync(
            currentUser,
            permissionChecker,
            cancellationToken);

        var ownershipError = await IdentityAuthorityGuard.EnsureCallerOwnsRolePermissionsAsync(
            dbContext,
            callerPerms,
            role.Id,
            cancellationToken);
        if (ownershipError is not null)
        {
            return ownershipError;
        }

        var affectedUserIds = await dbContext.UserRoles
            .AsNoTracking()
            .Where(ur => ur.RoleId == role.Id)
            .Select(ur => ur.UserId)
            .Distinct()
            .ToListAsync(cancellationToken);

        await dbContext.UserRoles.Where(ur => ur.RoleId == role.Id).ExecuteDeleteAsync(cancellationToken);
        await dbContext.RoleMenus.Where(rm => rm.RoleId == role.Id).ExecuteDeleteAsync(cancellationToken);
        await dbContext.RolePermissions.Where(rp => rp.RoleId == role.Id).ExecuteDeleteAsync(cancellationToken);

        dbContext.Roles.Remove(role);
        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        foreach (var userId in affectedUserIds)
        {
            await cacheService.RemoveAsync(SystemCacheKeys.UserPermissions(userId), cancellationToken);
        }

        return Result.Success();
    }
}
