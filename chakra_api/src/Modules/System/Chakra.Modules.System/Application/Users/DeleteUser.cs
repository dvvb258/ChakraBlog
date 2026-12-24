using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Infrastructure.Persistence;
using Chakra.Modules.System.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Users;

/// <summary>
/// Command soft-deleting a user account and immediately revoking all active tokens.
/// </summary>
public sealed record DeleteUserCommand(long UserId) : ICommand<Result>;

/// <summary>
/// Handles <see cref="DeleteUserCommand"/>.
/// </summary>
public sealed class DeleteUserHandler(
    SystemDbContext dbContext,
    ICurrentUser currentUser,
    IPermissionChecker permissionChecker,
    ICacheService cacheService,
    TimeProvider timeProvider)
    : ICommandHandler<DeleteUserCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(DeleteUserCommand request, CancellationToken cancellationToken)
    {
        if (currentUser.UserId == request.UserId)
        {
            return Result.Failure("SYSTEM.CANNOT_DELETE_SELF", "You cannot delete your own active account.");
        }

        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var user = await dbContext.Users.FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);
        if (user is null)
        {
            return Result.NotFound("SYSTEM.USER_NOT_FOUND", $"User '{request.UserId}' was not found.");
        }

        var callerPerms = await IdentityAuthorityGuard.GetCallerPermissionsAsync(
            currentUser,
            permissionChecker,
            cancellationToken);

        if (user.IsSuperAdmin && !IdentityAuthorityGuard.IsSuperAdminCaller(callerPerms))
        {
            return Result.Forbidden(
                "SYSTEM.FORBIDDEN_SUPER_ADMIN",
                "Only active super-administrators can delete a super-admin account.");
        }

        var userOwnershipError = await IdentityAuthorityGuard.EnsureCallerOwnsUserPermissionsAsync(
            dbContext,
            callerPerms,
            user.Id,
            cancellationToken);
        if (userOwnershipError is not null)
        {
            return userOwnershipError;
        }

        if (user.IsSuperAdmin && user.IsActive)
        {
            await dbContext.Database.ExecuteSqlRawAsync(
                "SELECT pg_advisory_xact_lock(hashtext('system:super-admin:mutation'));",
                cancellationToken);

            if (!await IdentityAuthorityGuard.HasAnotherActiveSuperAdminAsync(dbContext, user.Id, cancellationToken))
            {
                return Result.Failure(
                    "SYSTEM.LAST_SUPER_ADMIN",
                    "Cannot delete the last active super-administrator.");
            }
        }

        var utcNow = timeProvider.GetUtcNow();
        long? actorId = currentUser.IsAuthenticated && currentUser.UserId > 0 ? currentUser.UserId : null;
        user.DeleteAccount(utcNow, actorId);

        await dbContext.SaveChangesAsync(cancellationToken);

        await dbContext.RefreshTokens
            .Where(rt => rt.UserId == user.Id && rt.RevokedAt == null)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(rt => rt.RevokedAt, utcNow)
                    .SetProperty(rt => rt.RevokeReason, "User account deleted")
                    .SetProperty(rt => rt.Version, rt => rt.Version + 1),
                cancellationToken);

        await tx.CommitAsync(cancellationToken);

        await cacheService.RemoveAsync(SystemCacheKeys.UserAccess(user.Id), cancellationToken);
        await cacheService.RemoveAsync(SystemCacheKeys.UserPermissions(user.Id), cancellationToken);

        return Result.Success();
    }
}
