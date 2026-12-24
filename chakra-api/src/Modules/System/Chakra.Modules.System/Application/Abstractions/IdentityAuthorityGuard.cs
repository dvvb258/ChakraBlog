using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Constants;
using Chakra.Modules.System.Domain.Constants;
using Chakra.Modules.System.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Abstractions;

/// <summary>
/// Shared privilege-escalation, system-role protection, and super-admin safeguards across System RBAC handlers.
/// </summary>
internal static class IdentityAuthorityGuard
{
    internal static HashSet<string> CollectPermissionCodes(IEnumerable<IPermissionDefinitionProvider> providers) =>
        providers
            .SelectMany(p => p.GetPermissions())
            .Select(p => p.Code)
            .ToHashSet(StringComparer.Ordinal);

    internal static async Task<IReadOnlySet<string>> GetCallerPermissionsAsync(
        ICurrentUser currentUser,
        IPermissionChecker permissionChecker,
        CancellationToken cancellationToken)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId <= 0)
        {
            return new HashSet<string>(StringComparer.Ordinal);
        }

        return await permissionChecker.GetUserPermissionsAsync(currentUser.UserId, cancellationToken);
    }

    internal static bool IsSuperAdminCaller(IReadOnlySet<string> callerPermissions)
        => callerPermissions.Contains(PermissionMetadata.SuperAdminWildcard);

    internal static async Task<Result?> EnsureCanModifyRoleAsync(
        ICurrentUser currentUser,
        IPermissionChecker permissionChecker,
        string roleCode,
        bool isSystem,
        CancellationToken cancellationToken)
    {
        if (string.Equals(roleCode, IdentityRoleCodes.SuperAdmin, StringComparison.Ordinal))
        {
            return Result.Failure("SYSTEM.SYSTEM_ROLE_LOCKED", "The built-in super_admin role cannot be modified.");
        }

        if (!isSystem)
        {
            return null;
        }

        var callerPerms = await GetCallerPermissionsAsync(currentUser, permissionChecker, cancellationToken);
        return ValidateSystemRoleModification(roleCode, isSystem, callerPerms);
    }

    internal static Result? ValidateSystemRoleModification(
        string roleCode,
        bool isSystem,
        IReadOnlySet<string> callerPermissions)
    {
        if (string.Equals(roleCode, IdentityRoleCodes.SuperAdmin, StringComparison.Ordinal))
        {
            return Result.Failure("SYSTEM.SYSTEM_ROLE_LOCKED", "The built-in super_admin role cannot be modified.");
        }

        if (isSystem && !IsSuperAdminCaller(callerPermissions))
        {
            return Result.Forbidden("SYSTEM.SYSTEM_ROLE_LOCKED", "Only super-administrators can modify built-in system roles.");
        }

        return null;
    }

    internal static async Task<Result?> ValidateRoleAssignmentAsync(
        SystemDbContext dbContext,
        IReadOnlySet<string> callerPermissions,
        IReadOnlyCollection<long> roleIds,
        bool targetIsSuperAdmin,
        CancellationToken cancellationToken)
    {
        if (roleIds.Count == 0)
        {
            return null;
        }

        var roles = await dbContext.Roles
            .AsNoTracking()
            .Where(r => roleIds.Contains(r.Id))
            .Select(r => new { r.Id, r.Code })
            .ToListAsync(cancellationToken);

        if (roles.Count != roleIds.Count)
        {
            return Result.NotFound("SYSTEM.ROLE_NOT_FOUND", "One or more specified roles do not exist.");
        }

        if (roles.Any(r => string.Equals(r.Code, IdentityRoleCodes.SuperAdmin, StringComparison.Ordinal)))
        {
            if (!IsSuperAdminCaller(callerPermissions))
            {
                return Result.Forbidden(
                    "SYSTEM.FORBIDDEN_SUPER_ADMIN_ROLE",
                    "Only active super-administrators can assign the super_admin role.");
            }

            if (!targetIsSuperAdmin)
            {
                return Result.Validation(
                    "SYSTEM.SUPER_ADMIN_ROLE_REQUIRES_FLAG",
                    "The super_admin role can only be assigned to super-administrator accounts.");
            }
        }

        if (!IsSuperAdminCaller(callerPermissions))
        {
            var requiredPermissions = await dbContext.RolePermissions
                .AsNoTracking()
                .Where(rp => roleIds.Contains(rp.RoleId))
                .Select(rp => rp.PermissionCode)
                .Distinct()
                .ToListAsync(cancellationToken);

            if (requiredPermissions.Any(p => !callerPermissions.Contains(p)))
            {
                return Result.Forbidden(
                    "SYSTEM.PRIVILEGE_ESCALATION",
                    "You cannot assign roles that grant permissions you do not possess.");
            }
        }

        return null;
    }

    internal static async Task<Result?> EnsureCallerOwnsRolePermissionsAsync(
        SystemDbContext dbContext,
        IReadOnlySet<string> callerPermissions,
        long roleId,
        CancellationToken cancellationToken)
    {
        if (IsSuperAdminCaller(callerPermissions))
        {
            return null;
        }

        var requiredPermissions = await dbContext.RolePermissions
            .AsNoTracking()
            .Where(rp => rp.RoleId == roleId)
            .Select(rp => rp.PermissionCode)
            .Distinct()
            .ToListAsync(cancellationToken);

        if (requiredPermissions.Any(p => !callerPermissions.Contains(p)))
        {
            return Result.Forbidden(
                "SYSTEM.PRIVILEGE_ESCALATION",
                "You cannot delete or modify roles that grant permissions you do not possess.");
        }

        return null;
    }

    internal static async Task<Result?> EnsureCallerOwnsUserPermissionsAsync(
        SystemDbContext dbContext,
        IReadOnlySet<string> callerPermissions,
        long targetUserId,
        CancellationToken cancellationToken)
    {
        if (IsSuperAdminCaller(callerPermissions))
        {
            return null;
        }

        var targetPermissions = await (
            from ur in dbContext.UserRoles.AsNoTracking()
            join rp in dbContext.RolePermissions.AsNoTracking() on ur.RoleId equals rp.RoleId
            where ur.UserId == targetUserId
            select rp.PermissionCode)
            .Distinct()
            .ToListAsync(cancellationToken);

        if (targetPermissions.Any(p => !callerPermissions.Contains(p)))
        {
            return Result.Forbidden(
                "SYSTEM.PRIVILEGE_ESCALATION",
                "You cannot manage a user who holds permissions you do not possess.");
        }

        return null;
    }

    internal static bool MeetsPasswordComplexity(string password)
    {
        if (string.IsNullOrEmpty(password))
        {
            return false;
        }

        var hasUpper = false;
        var hasLower = false;
        var hasDigit = false;
        var hasSymbol = false;

        foreach (var ch in password)
        {
            if (char.IsUpper(ch))
            {
                hasUpper = true;
            }
            else if (char.IsLower(ch))
            {
                hasLower = true;
            }
            else if (char.IsDigit(ch))
            {
                hasDigit = true;
            }
            else
            {
                hasSymbol = true;
            }
        }

        var categories = (hasUpper ? 1 : 0) + (hasLower ? 1 : 0) + (hasDigit ? 1 : 0) + (hasSymbol ? 1 : 0);
        return categories >= 3;
    }

    internal static Task<bool> HasAnotherActiveSuperAdminAsync(
        SystemDbContext dbContext,
        long excludedUserId,
        CancellationToken cancellationToken)
    {
        return dbContext.Users
            .AsNoTracking()
            .AnyAsync(
                u => u.IsSuperAdmin && u.IsActive && u.Id != excludedUserId,
                cancellationToken);
    }
}
