using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Infrastructure.Persistence;
using Chakra.Modules.System.Infrastructure.Services;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Users;

/// <summary>
/// Command replacing all role assignments for a user.
/// </summary>
public sealed record SetUserRolesCommand(long UserId, IReadOnlyList<long> RoleIds) : ICommand<Result>;

/// <summary>
/// Validator for <see cref="SetUserRolesCommand"/>.
/// </summary>
public sealed class SetUserRolesCommandValidator : AbstractValidator<SetUserRolesCommand>
{
    /// <summary>Initializes a new instance of the <see cref="SetUserRolesCommandValidator"/> class.</summary>
    public SetUserRolesCommandValidator()
    {
        RuleFor(x => x.UserId).GreaterThan(0);
        RuleFor(x => x.RoleIds).NotNull();
        RuleForEach(x => x.RoleIds).GreaterThan(0);
    }
}

/// <summary>
/// Handles <see cref="SetUserRolesCommand"/>.
/// </summary>
public sealed class SetUserRolesHandler(
    SystemDbContext dbContext,
    ICurrentUser currentUser,
    IPermissionChecker permissionChecker,
    ICacheService cacheService)
    : ICommandHandler<SetUserRolesCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(SetUserRolesCommand request, CancellationToken cancellationToken)
    {
        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var user = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.Id == request.UserId)
            .Select(u => new { u.Id, u.IsSuperAdmin })
            .FirstOrDefaultAsync(cancellationToken);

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
                "Only active super-administrators can modify roles of a super-admin.");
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

        var roleIds = request.RoleIds.Distinct().ToArray();
        var roleValidation = await IdentityAuthorityGuard.ValidateRoleAssignmentAsync(
            dbContext,
            callerPerms,
            roleIds,
            user.IsSuperAdmin,
            cancellationToken);
        if (roleValidation is not null)
        {
            return roleValidation;
        }

        var existing = await dbContext.UserRoles
            .Where(ur => ur.UserId == request.UserId)
            .ToListAsync(cancellationToken);

        var targetSet = roleIds.ToHashSet();
        var existingSet = existing.Select(ur => ur.RoleId).ToHashSet();
        var toRemove = existing.Where(ur => !targetSet.Contains(ur.RoleId)).ToList();
        var toAdd = roleIds.Where(id => !existingSet.Contains(id)).ToList();

        dbContext.UserRoles.RemoveRange(toRemove);
        dbContext.UserRoles.AddRange(toAdd.Select(roleId => new UserRole { UserId = request.UserId, RoleId = roleId }));

        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        if (toRemove.Count > 0 || toAdd.Count > 0)
        {
            await cacheService.RemoveAsync(SystemCacheKeys.UserPermissions(request.UserId), cancellationToken);
        }

        return Result.Success();
    }
}
