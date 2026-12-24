using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Common;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Contracts;
using Chakra.Modules.System.Domain.Constants;
using Chakra.Modules.System.Infrastructure.Persistence;
using Chakra.Modules.System.Infrastructure.Services;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Users;

/// <summary>
/// Command to update user profile, active state, or super-admin flag.
/// </summary>
public sealed record UpdateUserCommand(
    long UserId,
    string Nickname,
    string? Email,
    string? Avatar,
    bool IsActive,
    bool IsSuperAdmin) : ICommand<Result<UserSummaryDto>>;

/// <summary>
/// Validator for <see cref="UpdateUserCommand"/>.
/// </summary>
public sealed class UpdateUserCommandValidator : AbstractValidator<UpdateUserCommand>
{
    /// <summary>Initializes a new instance of the <see cref="UpdateUserCommandValidator"/> class.</summary>
    public UpdateUserCommandValidator()
    {
        RuleFor(x => x.UserId).GreaterThan(0);
        RuleFor(x => x.Nickname).NotEmpty().MaximumLength(128);
        RuleFor(x => x.Email)
            .Must(email => string.IsNullOrWhiteSpace(email) || UrlSafety.IsSafeEmail(email))
            .WithMessage("Invalid email address format.");
        RuleFor(x => x.Avatar)
            .Must(avatar => string.IsNullOrWhiteSpace(avatar) || UrlSafety.IsSafeHttpOrRelativePath(avatar))
            .WithMessage("Avatar must be a safe relative path or HTTP(S) URL.");
    }
}

/// <summary>
/// Handles <see cref="UpdateUserCommand"/> with super-admin guardrails, advisory-lock protection for the last super-admin,
/// cache invalidation, and session revocation when disabled.
/// </summary>
public sealed class UpdateUserHandler(
    SystemDbContext dbContext,
    ICurrentUser currentUser,
    IPermissionChecker permissionChecker,
    ICacheService cacheService,
    TimeProvider timeProvider)
    : ICommandHandler<UpdateUserCommand, Result<UserSummaryDto>>
{
    /// <inheritdoc />
    public async Task<Result<UserSummaryDto>> Handle(UpdateUserCommand request, CancellationToken cancellationToken)
    {
        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var user = await dbContext.Users.FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);
        if (user is null)
        {
            return Result<UserSummaryDto>.NotFound("SYSTEM.USER_NOT_FOUND", $"User '{request.UserId}' was not found.");
        }

        if (currentUser.UserId == user.Id && !request.IsActive)
        {
            return Result<UserSummaryDto>.Failure("SYSTEM.CANNOT_DISABLE_SELF", "You cannot disable your own active account.");
        }

        var callerPerms = await IdentityAuthorityGuard.GetCallerPermissionsAsync(
            currentUser,
            permissionChecker,
            cancellationToken);

        if ((user.IsSuperAdmin || request.IsSuperAdmin) && !IdentityAuthorityGuard.IsSuperAdminCaller(callerPerms))
        {
            return Result<UserSummaryDto>.Forbidden(
                "SYSTEM.FORBIDDEN_SUPER_ADMIN",
                "Only active super-administrators can modify super-admin accounts or flags.");
        }

        var userOwnershipError = await IdentityAuthorityGuard.EnsureCallerOwnsUserPermissionsAsync(
            dbContext,
            callerPerms,
            user.Id,
            cancellationToken);
        if (userOwnershipError is not null)
        {
            return Result<UserSummaryDto>.FromFailure(userOwnershipError);
        }

        if (user.IsSuperAdmin && (!request.IsSuperAdmin || !request.IsActive))
        {
            await dbContext.Database.ExecuteSqlRawAsync(
                "SELECT pg_advisory_xact_lock(hashtext('system:super-admin:mutation'));",
                cancellationToken);

            if (!await IdentityAuthorityGuard.HasAnotherActiveSuperAdminAsync(dbContext, user.Id, cancellationToken))
            {
                return Result<UserSummaryDto>.Failure(
                    "SYSTEM.LAST_SUPER_ADMIN",
                    "Cannot disable or demote the last active super-administrator.");
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Email))
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            var emailExists = await dbContext.Users
                .AsNoTracking()
                .AnyAsync(u => u.Email == normalizedEmail && u.Id != user.Id, cancellationToken);
            if (emailExists)
            {
                return Result<UserSummaryDto>.Conflict(
                    "SYSTEM.EMAIL_EXISTS",
                    $"Email '{normalizedEmail}' is already in use.");
            }
        }

        var utcNow = timeProvider.GetUtcNow();
        var accessChanged = user.IsActive != request.IsActive;
        var superAdminChanged = user.IsSuperAdmin != request.IsSuperAdmin;

        user.UpdateProfile(request.Nickname, request.Email, request.Avatar);
        user.SetActive(request.IsActive, utcNow);
        user.SetSuperAdmin(request.IsSuperAdmin);

        await dbContext.SaveChangesAsync(cancellationToken);

        if (superAdminChanged && !request.IsSuperAdmin)
        {
            var superAdminRoleIds = await dbContext.Roles
                .IgnoreQueryFilters()
                .AsNoTracking()
                .Where(r => r.Code == IdentityRoleCodes.SuperAdmin)
                .Select(r => r.Id)
                .ToListAsync(cancellationToken);

            await dbContext.UserRoles
                .Where(ur => ur.UserId == user.Id && superAdminRoleIds.Contains(ur.RoleId))
                .ExecuteDeleteAsync(cancellationToken);
        }

        if (accessChanged && !request.IsActive)
        {
            await dbContext.RefreshTokens
                .Where(rt => rt.UserId == user.Id && rt.RevokedAt == null)
                .ExecuteUpdateAsync(
                    setters => setters
                        .SetProperty(rt => rt.RevokedAt, utcNow)
                        .SetProperty(rt => rt.RevokeReason, "User disabled by administrator")
                        .SetProperty(rt => rt.Version, rt => rt.Version + 1),
                    cancellationToken);
        }

        await tx.CommitAsync(cancellationToken);

        if (accessChanged)
        {
            await cacheService.RemoveAsync(SystemCacheKeys.UserAccess(user.Id), cancellationToken);
        }

        if (accessChanged || superAdminChanged)
        {
            await cacheService.RemoveAsync(SystemCacheKeys.UserPermissions(user.Id), cancellationToken);
        }

        return Result.Success(new UserSummaryDto(
            user.Id,
            user.Username,
            user.Nickname,
            user.Email,
            user.Avatar,
            user.IsActive));
    }
}
