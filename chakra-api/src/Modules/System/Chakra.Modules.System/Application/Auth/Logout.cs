using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Infrastructure.Persistence;
using Chakra.Modules.System.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Auth;

/// <summary>
/// Command to log out the current user.
/// When <paramref name="RefreshToken"/> is provided, revokes only that session's refresh token family without disrupting other devices.
/// When omitted, revokes all active refresh tokens and invalidates all active access tokens across all devices.
/// </summary>
/// <param name="UserId">Authenticated user identifier.</param>
/// <param name="RefreshToken">Optional specific refresh token to revoke; if omitted, all user sessions are revoked.</param>
public sealed record LogoutCommand(long UserId, string? RefreshToken = null) : ICommand<Result>;

/// <summary>
/// Handles <see cref="LogoutCommand"/>.
/// </summary>
public sealed class LogoutHandler(
    SystemDbContext dbContext,
    ITokenService tokenService,
    ICacheService cacheService,
    TimeProvider timeProvider)
    : ICommandHandler<LogoutCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(LogoutCommand request, CancellationToken cancellationToken)
    {
        var user = await dbContext.Users.FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken);
        if (user is null)
        {
            return Result.NotFound("SYSTEM.USER_NOT_FOUND", "User account was not found.");
        }

        var utcNow = DateTimeOffset.FromUnixTimeMilliseconds(timeProvider.GetUtcNow().ToUnixTimeMilliseconds());

        if (!string.IsNullOrWhiteSpace(request.RefreshToken))
        {
            var tokenHash = tokenService.HashRefreshToken(request.RefreshToken);
            var familyId = await dbContext.RefreshTokens
                .AsNoTracking()
                .Where(rt => rt.TokenHash == tokenHash && rt.UserId == request.UserId)
                .Select(rt => (long?)rt.FamilyId)
                .FirstOrDefaultAsync(cancellationToken);

            if (familyId.HasValue)
            {
                await dbContext.RefreshTokens
                    .Where(rt => rt.FamilyId == familyId.Value && rt.RevokedAt == null)
                    .ExecuteUpdateAsync(
                        setters => setters
                            .SetProperty(rt => rt.RevokedAt, utcNow)
                            .SetProperty(rt => rt.RevokeReason, "User logged out")
                            .SetProperty(rt => rt.Version, rt => rt.Version + 1),
                        cancellationToken);
            }

            return Result.Success();
        }

        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        await dbContext.RefreshTokens
            .Where(rt => rt.UserId == request.UserId && rt.RevokedAt == null)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(rt => rt.RevokedAt, utcNow)
                    .SetProperty(rt => rt.RevokeReason, "User logged out all sessions")
                    .SetProperty(rt => rt.Version, rt => rt.Version + 1),
                cancellationToken);

        user.InvalidateTokens(utcNow);
        user.StampUpdated(utcNow, request.UserId);
        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        await cacheService.RemoveAsync(SystemCacheKeys.UserAccess(request.UserId), cancellationToken);
        await cacheService.RemoveAsync(SystemCacheKeys.UserPermissions(request.UserId), cancellationToken);

        return Result.Success();
    }
}
