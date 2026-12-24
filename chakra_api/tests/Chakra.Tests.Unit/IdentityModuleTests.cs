using Chakra.BuildingBlocks.Core.Options;
using Chakra.Modules.System.Application.Auth;
using Chakra.Modules.System.Application.Users;
using Chakra.Modules.System.Domain.Entities;
using Chakra.Modules.System.Infrastructure.Services;
using FluentAssertions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Chakra.Tests.Unit;

public class IdentityModuleTests
{
    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        private DateTimeOffset _utcNow = utcNow;

        public override DateTimeOffset GetUtcNow() => _utcNow;

        public void AdvanceBy(TimeSpan delta) => _utcNow = _utcNow.Add(delta);
    }

    [Fact]
    public void PasswordHasher_ShouldVerifyCorrectPassword_AndRejectInvalid()
    {
        var hasher = new PasswordHasher();
        var hash = hasher.HashPassword("Chakra@2026!");

        hasher.VerifyPassword("Chakra@2026!", hash).Should().BeTrue();
        hasher.VerifyPassword("WrongPass", hash).Should().BeFalse();
        hasher.VerifyPassword("Chakra@2026!", "malformed-hash").Should().BeFalse();
    }

    [Fact]
    public void JwtTokenService_ShouldIssueValidTokenPair_AndHashRefreshTokenDeterministically()
    {
        var clock = new FixedTimeProvider(new DateTimeOffset(2026, 12, 10, 4, 0, 0, TimeSpan.Zero));
        var jwtOptions = Options.Create(new JwtOptions
        {
            Issuer = "ChakraCore",
            Audience = "ChakraCore.Clients",
            Secret = "UnitTest-Super-Secret-Key-At-Least-32-Chars-Long!",
            AccessTokenMinutes = 30,
            RefreshTokenDays = 7,
        });

        var tokenService = new JwtTokenService(jwtOptions, clock);
        var user = User.Rehydrate(
            id: 1001L,
            username: "admin",
            passwordHash: "hash",
            nickname: "Administrator",
            email: "admin@chakra.local",
            avatar: null,
            isActive: true,
            isSuperAdmin: true,
            tokenValidAfter: clock.GetUtcNow(),
            createdAt: clock.GetUtcNow(),
            createdBy: null,
            updatedAt: clock.GetUtcNow(),
            updatedBy: null,
            isDeleted: false,
            deletedAt: null,
            deletedBy: null,
            version: 1);

        var pair = tokenService.GenerateTokenPair(user);

        pair.AccessToken.Should().NotBeNullOrWhiteSpace();
        pair.RawRefreshToken.Should().NotBeNullOrWhiteSpace();
        pair.RefreshTokenHash.Should().Be(tokenService.HashRefreshToken(pair.RawRefreshToken));
        pair.AccessTokenExpiresAt.Should().Be(clock.GetUtcNow().AddMinutes(30));
        pair.RefreshTokenExpiresAt.Should().Be(clock.GetUtcNow().AddDays(7));
    }

    [Fact]
    public void UserEntity_ShouldEnforceStateTransitions_AndTokenInvalidation()
    {
        var clock = new FixedTimeProvider(new DateTimeOffset(2026, 12, 10, 4, 0, 0, TimeSpan.Zero));
        var user = User.Create("Alice", "hash-v1", "Alice", "Alice@Example.com", null, false, clock.GetUtcNow());

        user.Username.Should().Be("alice");
        user.Email.Should().Be("alice@example.com");
        user.IsActive.Should().BeTrue();
        user.IsDeleted.Should().BeFalse();

        clock.AdvanceBy(TimeSpan.FromMinutes(5));
        user.ChangePassword("hash-v2", clock.GetUtcNow());
        user.PasswordHash.Should().Be("hash-v2");
        user.TokenValidAfter.Should().Be(clock.GetUtcNow());

        clock.AdvanceBy(TimeSpan.FromMinutes(5));
        user.DeleteAccount(clock.GetUtcNow());
        user.IsActive.Should().BeFalse();
        user.IsDeleted.Should().BeTrue();
        user.TokenValidAfter.Should().Be(clock.GetUtcNow());
    }

    [Fact]
    public void SystemConfigEntity_ShouldNormalizeKeyAndUpdateFields()
    {
        var config = SystemConfig.Create(" Site.Title ", "Chakra", " General ", "Site title", isPublic: true);
        config.Key.Should().Be("Site.Title");
        config.Group.Should().Be("General");
        config.IsPublic.Should().BeTrue();

        config.Update("Chakra v2", "Branding", "Updated", isPublic: false);
        config.Value.Should().Be("Chakra v2");
        config.Group.Should().Be("Branding");
        config.IsPublic.Should().BeFalse();
    }

    [Fact]
    public void Validators_ShouldRejectWeakPasswords_AndUnsafeUrls()
    {
        var createValidator = new CreateUserCommandValidator();
        var weakResult = createValidator.Validate(new CreateUserCommand(
            "bob",
            "lowercaseonly",
            "Bob",
            "bob@example.com",
            "javascript:alert(1)",
            false));

        weakResult.IsValid.Should().BeFalse();
        weakResult.Errors.Should().Contain(e => e.PropertyName == nameof(CreateUserCommand.Password));
        weakResult.Errors.Should().Contain(e => e.PropertyName == nameof(CreateUserCommand.Avatar));

        var strongResult = createValidator.Validate(new CreateUserCommand(
            "bob",
            "StrongPass1!",
            "Bob",
            "bob@example.com",
            "/uploads/avatars/bob.png",
            false));

        strongResult.IsValid.Should().BeTrue();

        var changePwdValidator = new ChangePasswordCommandValidator();
        var weakPwdResult = changePwdValidator.Validate(new ChangePasswordCommand(1001L, "StrongPass1!", "alllowercase"));
        weakPwdResult.IsValid.Should().BeFalse();

        var strongPwdResult = changePwdValidator.Validate(new ChangePasswordCommand(1001L, "StrongPass1!", "NewPass#567"));
        strongPwdResult.IsValid.Should().BeTrue();
    }
}
