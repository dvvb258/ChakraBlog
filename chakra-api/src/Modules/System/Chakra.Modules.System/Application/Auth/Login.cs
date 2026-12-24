using System.Security.Cryptography;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Attributes;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Contracts;
using Chakra.Modules.System.Domain.Entities;
using Chakra.Modules.System.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Application.Auth;

/// <summary>
/// Authenticated session payload returned by login and token refresh operations.
/// </summary>
/// <param name="AccessToken">JWT bearer access token.</param>
/// <param name="AccessTokenExpiresAt">UTC expiration timestamp of the access token.</param>
/// <param name="RefreshToken">Opaque rotating refresh token.</param>
/// <param name="RefreshTokenExpiresAt">UTC expiration timestamp of the refresh token.</param>
/// <param name="User">Authenticated user summary.</param>
public sealed record LoginResponse(
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAt,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAt,
    UserSummaryDto User);

/// <summary>
/// Command to authenticate a user with username and password.
/// </summary>
/// <param name="Username">Login username.</param>
/// <param name="Password">Plaintext password.</param>
[SkipAuditLog]
public sealed record LoginCommand(string Username, string Password) : ICommand<Result<LoginResponse>>;

/// <summary>
/// Validator for <see cref="LoginCommand"/>.
/// </summary>
public sealed class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    /// <summary>Initializes a new instance of the <see cref="LoginCommandValidator"/> class.</summary>
    public LoginCommandValidator()
    {
        RuleFor(x => x.Username).NotEmpty().MaximumLength(64);
        RuleFor(x => x.Password).NotEmpty().MaximumLength(128);
    }
}

/// <summary>
/// Handles <see cref="LoginCommand"/> with password verification, account status checks,
/// JWT issuance, and refresh token family creation.
/// </summary>
public sealed class LoginHandler(
    SystemDbContext dbContext,
    IPasswordHasher passwordHasher,
    ITokenService tokenService,
    IAuditLogQueue auditLogQueue,
    IRequestContext requestContext,
    TimeProvider timeProvider)
    : ICommandHandler<LoginCommand, Result<LoginResponse>>
{
    // Constant PBKDF2 dummy hash used when username does not exist to prevent timing enumeration.
    private const string DummyPasswordHash = "pbkdf2-sha256$210000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

    /// <inheritdoc />
    public async Task<Result<LoginResponse>> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var startTimestamp = timeProvider.GetTimestamp();
        var normalizedUsername = request.Username.Trim().ToLowerInvariant();

        var user = await dbContext.Users
            .FirstOrDefaultAsync(u => u.Username == normalizedUsername, cancellationToken);

        if (user is null)
        {
            _ = passwordHasher.VerifyPassword(request.Password, DummyPasswordHash);
            EnqueueLoginAudit(null, normalizedUsername, isSuccess: false, "SYSTEM.INVALID_CREDENTIALS", "Invalid username or password.", startTimestamp);
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.INVALID_CREDENTIALS",
                "Invalid username or password.");
        }

        if (!passwordHasher.VerifyPassword(request.Password, user.PasswordHash))
        {
            EnqueueLoginAudit(user.Id, user.Username, isSuccess: false, "SYSTEM.INVALID_CREDENTIALS", "Invalid username or password.", startTimestamp);
            return Result<LoginResponse>.Unauthorized(
                "SYSTEM.INVALID_CREDENTIALS",
                "Invalid username or password.");
        }

        if (!user.IsActive)
        {
            EnqueueLoginAudit(user.Id, user.Username, isSuccess: false, "SYSTEM.USER_DISABLED", "This user account has been disabled.", startTimestamp);
            return Result<LoginResponse>.Forbidden(
                "SYSTEM.USER_DISABLED",
                "This user account has been disabled.");
        }

        var utcNow = timeProvider.GetUtcNow();
        if (passwordHasher.NeedsRehash(user.PasswordHash))
        {
            user.UpgradePasswordHash(passwordHasher.HashPassword(request.Password));
            user.StampUpdated(utcNow, user.Id);
        }

        var tokenPair = tokenService.GenerateTokenPair(user);
        var familyId = GeneratePositiveFamilyId();
        var refreshToken = RefreshToken.Create(
            user.Id,
            familyId,
            tokenPair.RefreshTokenHash,
            tokenPair.RefreshTokenExpiresAt,
            utcNow);

        dbContext.RefreshTokens.Add(refreshToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        EnqueueLoginAudit(user.Id, user.Username, isSuccess: true, null, null, startTimestamp);

        return Result.Success(new LoginResponse(
            tokenPair.AccessToken,
            tokenPair.AccessTokenExpiresAt,
            tokenPair.RawRefreshToken,
            tokenPair.RefreshTokenExpiresAt,
            new UserSummaryDto(user.Id, user.Username, user.Nickname, user.Email, user.Avatar, user.IsActive)));
    }

    private static long GeneratePositiveFamilyId()
    {
        Span<byte> buffer = stackalloc byte[8];
        RandomNumberGenerator.Fill(buffer);
        var value = BitConverter.ToInt64(buffer) & 0x001F_FFFF_FFFF_FFFFL;
        return value == 0 ? 1 : value;
    }

    private void EnqueueLoginAudit(
        long? userId,
        string username,
        bool isSuccess,
        string? errorCode,
        string? errorMessage,
        long startTimestamp)
    {
        var durationMs = (long)Math.Round(timeProvider.GetElapsedTime(startTimestamp).TotalMilliseconds);
        auditLogQueue.TryEnqueue(new AuditLogEntry(
            ActionName: nameof(LoginCommand),
            UserId: userId,
            Username: username,
            IsSuccess: isSuccess,
            ErrorCode: errorCode,
            DurationMs: durationMs,
            OccurredAt: timeProvider.GetUtcNow(),
            TraceId: requestContext.TraceId,
            Resource: requestContext.Resource,
            IpAddress: requestContext.IpAddress,
            ErrorMessage: errorMessage));
    }
}
