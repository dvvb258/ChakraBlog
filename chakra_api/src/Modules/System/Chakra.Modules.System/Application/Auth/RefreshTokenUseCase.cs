using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Attributes;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Contracts;
using Chakra.Modules.System.Domain.Entities;
using Chakra.Modules.System.Infrastructure.Persistence;
using Chakra.Modules.System.Infrastructure.Services;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Auth;

/// <summary>
/// Command to rotate an existing refresh token and issue a fresh token pair.
/// </summary>
/// <param name="RefreshToken">Raw opaque refresh token.</param>
[SkipAuditLog]
public sealed record RefreshTokenCommand(string RefreshToken) : ICommand<Result<LoginResponse>>;

/// <summary>
/// Validator for <see cref="RefreshTokenCommand"/>.
/// </summary>
public sealed class RefreshTokenCommandValidator : AbstractValidator<RefreshTokenCommand>
{
    /// <summary>Initializes a new instance of the <see cref="RefreshTokenCommandValidator"/> class.</summary>
    public RefreshTokenCommandValidator()
    {
        RuleFor(x => x.RefreshToken).NotEmpty().MaximumLength(512);
    }
}

/// <summary>
/// Handles <see cref="RefreshTokenCommand"/> with atomic refresh token rotation and token-family reuse detection.
/// Distinguishes normal revocations/expirations and in-flight concurrent races from delayed rotated-token reuse.
/// </summary>
public sealed class RefreshTokenHandler(
    SystemDbContext dbContext,
    ITokenService tokenService,
    ICacheService cacheService,
    TimeProvider timeProvider)
    : ICommandHandler<RefreshTokenCommand, Result<LoginResponse>>
{
    private static readonly TimeSpan ConcurrentRotationGraceWindow = TimeSpan.FromSeconds(1);

    /// <inheritdoc />
    public async Task<Result<LoginResponse>> Handle(RefreshTokenCommand request, CancellationToken cancellationToken)
    {
        var tokenHash = tokenService.HashRefreshToken(request.RefreshToken);

        var existing = await dbContext.RefreshTokens
            .AsNoTracking()
            .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);

        if (existing is null)
        {
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.INVALID_REFRESH_TOKEN",
                "Refresh token is invalid.");
        }

        var utcNow = timeProvider.GetUtcNow();

        if (existing.IsRevoked)
        {
            return await HandleRevokedTokenAsync(existing, utcNow, cancellationToken);
        }

        if (existing.ExpiresAt <= utcNow)
        {
            await dbContext.RefreshTokens
                .Where(rt => rt.Id == existing.Id && rt.RevokedAt == null)
                .ExecuteUpdateAsync(
                    setters => setters
                        .SetProperty(rt => rt.RevokedAt, utcNow)
                        .SetProperty(rt => rt.RevokeReason, "Expired")
                        .SetProperty(rt => rt.Version, rt => rt.Version + 1),
                    cancellationToken);

            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.REFRESH_TOKEN_EXPIRED",
                "Refresh token has expired.");
        }

        var user = await dbContext.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == existing.UserId, cancellationToken);

        if (user is null)
        {
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.INVALID_REFRESH_TOKEN",
                "Associated user account no longer exists.");
        }

        if (!user.IsActive)
        {
            return Result<LoginResponse>.Forbidden(
                "SYSTEM.USER_DISABLED",
                "This user account has been disabled.");
        }

        var newPair = tokenService.GenerateTokenPair(user);
        var replacement = RefreshToken.Create(
            user.Id,
            existing.FamilyId,
            newPair.RefreshTokenHash,
            newPair.RefreshTokenExpiresAt,
            utcNow);

        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var claimedCount = await dbContext.RefreshTokens
            .Where(rt => rt.Id == existing.Id && rt.RevokedAt == null && rt.ExpiresAt > utcNow)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(rt => rt.RevokedAt, utcNow)
                    .SetProperty(rt => rt.RevokeReason, "Rotated")
                    .SetProperty(rt => rt.ReplacedByTokenHash, newPair.RefreshTokenHash)
                    .SetProperty(rt => rt.Version, rt => rt.Version + 1),
                cancellationToken);

        if (claimedCount != 1)
        {
            await tx.RollbackAsync(cancellationToken);
            return await ResolveLostRaceAsync(existing.Id, utcNow, cancellationToken);
        }

        dbContext.RefreshTokens.Add(replacement);
        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        return Result.Success(new LoginResponse(
            newPair.AccessToken,
            newPair.AccessTokenExpiresAt,
            newPair.RawRefreshToken,
            newPair.RefreshTokenExpiresAt,
            new UserSummaryDto(user.Id, user.Username, user.Nickname, user.Email, user.Avatar, user.IsActive)));
    }

    private async Task<Result<LoginResponse>> ResolveLostRaceAsync(
        long tokenId,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken)
    {
        var latest = await dbContext.RefreshTokens
            .AsNoTracking()
            .FirstOrDefaultAsync(rt => rt.Id == tokenId, cancellationToken);

        if (latest is null)
        {
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.INVALID_REFRESH_TOKEN",
                "Refresh token is invalid.");
        }

        if (latest.IsRevoked)
        {
            return await HandleRevokedTokenAsync(latest, utcNow, cancellationToken);
        }

        if (latest.ExpiresAt <= utcNow)
        {
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.REFRESH_TOKEN_EXPIRED",
                "Refresh token has expired.");
        }

        return Result<LoginResponse>.Unauthorized(
            "SYSTEM.INVALID_REFRESH_TOKEN",
            "Refresh token is invalid.");
    }

    private async Task<Result<LoginResponse>> HandleRevokedTokenAsync(
        RefreshToken token,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken)
    {
        if (string.Equals(token.RevokeReason, "Expired", StringComparison.Ordinal))
        {
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.REFRESH_TOKEN_EXPIRED",
                "Refresh token has expired.");
        }

        if (string.Equals(token.RevokeReason, "Refresh token reuse detected", StringComparison.Ordinal))
        {
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.REFRESH_TOKEN_REUSED",
                "Refresh token reuse detected; session has been revoked.");
        }

        if (!string.Equals(token.RevokeReason, "Rotated", StringComparison.Ordinal))
        {
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.INVALID_REFRESH_TOKEN",
                "Refresh token has been revoked.");
        }

        if (token.RevokedAt.HasValue && utcNow - token.RevokedAt.Value < ConcurrentRotationGraceWindow)
        {
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.REFRESH_TOKEN_CONCURRENT",
                "Refresh token was already rotated by a concurrent request.");
        }

        return await HandleTokenReuseAsync(token.UserId, utcNow, cancellationToken);
    }

    private async Task<Result<LoginResponse>> HandleTokenReuseAsync(
        long userId,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken)
    {
        var truncatedNow = DateTimeOffset.FromUnixTimeMilliseconds(utcNow.ToUnixTimeMilliseconds());
        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        await dbContext.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAt == null)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(rt => rt.RevokedAt, utcNow)
                    .SetProperty(rt => rt.RevokeReason, "Refresh token reuse detected")
                    .SetProperty(rt => rt.Version, rt => rt.Version + 1),
                cancellationToken);

        await dbContext.Users
            .Where(u => u.Id == userId)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(u => u.TokenValidAfter, truncatedNow)
                    .SetProperty(u => u.UpdatedAt, utcNow)
                    .SetProperty(u => u.Version, u => u.Version + 1),
                cancellationToken);

        await tx.CommitAsync(cancellationToken);

        await cacheService.RemoveAsync(SystemCacheKeys.UserAccess(userId), cancellationToken);
        await cacheService.RemoveAsync(SystemCacheKeys.UserPermissions(userId), cancellationToken);

        return Result<LoginResponse>.Unauthorized(
            "SYSTEM.REFRESH_TOKEN_REUSED",
            "Refresh token reuse detected; session has been revoked.");
    }
}
