using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Infrastructure.Persistence;
using Chakra.Modules.System.Infrastructure.Services;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Auth;

/// <summary>
/// Command allowing an authenticated user to change their own password.
/// Revokes all active sessions upon success.
/// </summary>
/// <param name="UserId">Authenticated user identifier.</param>
/// <param name="CurrentPassword">Current plaintext password.</param>
/// <param name="NewPassword">New plaintext password.</param>
public sealed record ChangePasswordCommand(
    long UserId,
    string CurrentPassword,
    string NewPassword) : ICommand<Result>;

/// <summary>
/// Validator for <see cref="ChangePasswordCommand"/>.
/// </summary>
public sealed class ChangePasswordCommandValidator : AbstractValidator<ChangePasswordCommand>
{
    /// <summary>Initializes a new instance of the <see cref="ChangePasswordCommandValidator"/> class.</summary>
    public ChangePasswordCommandValidator()
    {
        RuleFor(x => x.CurrentPassword).NotEmpty().MaximumLength(128);
        RuleFor(x => x.NewPassword)
            .NotEmpty()
            .MinimumLength(8)
            .MaximumLength(128)
            .Must(IdentityAuthorityGuard.MeetsPasswordComplexity)
            .WithMessage("Password must include at least 3 of: uppercase letters, lowercase letters, digits, and symbols.");
    }
}

/// <summary>
/// Handles <see cref="ChangePasswordCommand"/>.
/// </summary>
public sealed class ChangePasswordHandler(
    SystemDbContext dbContext,
    IPasswordHasher passwordHasher,
    ICacheService cacheService,
    TimeProvider timeProvider)
    : ICommandHandler<ChangePasswordCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(ChangePasswordCommand request, CancellationToken cancellationToken)
    {
        var user = await dbContext.Users.FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);
        if (user is null)
        {
            return Result.NotFound("SYSTEM.USER_NOT_FOUND", "User account was not found.");
        }

        if (!user.IsActive)
        {
            return Result.Forbidden("SYSTEM.USER_DISABLED", "This user account has been disabled.");
        }

        if (string.Equals(request.CurrentPassword, request.NewPassword, StringComparison.Ordinal))
        {
            return Result.Validation(
                "SYSTEM.PASSWORD_UNCHANGED",
                "New password must differ from the current password.");
        }

        if (!passwordHasher.VerifyPassword(request.CurrentPassword, user.PasswordHash))
        {
            return Result.Validation(
                "SYSTEM.INVALID_CURRENT_PASSWORD",
                "Current password is incorrect.");
        }

        var utcNow = timeProvider.GetUtcNow();
        user.ChangePassword(passwordHasher.HashPassword(request.NewPassword), utcNow);
        user.StampUpdated(utcNow, user.Id);

        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        await dbContext.RefreshTokens
            .Where(rt => rt.UserId == user.Id && rt.RevokedAt == null)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(rt => rt.RevokedAt, utcNow)
                    .SetProperty(rt => rt.RevokeReason, "Password changed")
                    .SetProperty(rt => rt.Version, rt => rt.Version + 1),
                cancellationToken);

        await tx.CommitAsync(cancellationToken);
        await cacheService.RemoveAsync(SystemCacheKeys.UserAccess(user.Id), cancellationToken);

        return Result.Success();
    }
}
