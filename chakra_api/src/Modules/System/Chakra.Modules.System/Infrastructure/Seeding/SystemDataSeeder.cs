using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Common;
using Chakra.Modules.System.Application.Abstractions;
using Chakra.Modules.System.Domain.Constants;
using Chakra.Modules.System.Domain.Entities;
using Chakra.Modules.System.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Chakra.Modules.System.Infrastructure.Seeding;

/// <summary>
/// Idempotent startup data seeder initializing default system configurations, built-in roles,
/// default super-admin account, aggregated module navigation menus, and super-admin RBAC bindings.
/// </summary>
public sealed class SystemDataSeeder : IDataSeeder
{
    private readonly SystemDbContext _dbContext;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IEnumerable<IMenuSeedProvider> _menuProviders;
    private readonly IEnumerable<IPermissionDefinitionProvider> _permissionProviders;
    private readonly IConfiguration _configuration;
    private readonly IHostEnvironment _hostEnvironment;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<SystemDataSeeder> _logger;

    /// <inheritdoc />
    public int Order => 10;

    /// <summary>
    /// Initializes a new instance of the <see cref="SystemDataSeeder"/> class.
    /// </summary>
    /// <param name="dbContext">System EF Core context.</param>
    /// <param name="passwordHasher">Password hashing service.</param>
    /// <param name="menuProviders">Registered module menu seed providers.</param>
    /// <param name="permissionProviders">Registered module permission definition providers.</param>
    /// <param name="configuration">Application configuration.</param>
    /// <param name="hostEnvironment">Host environment used to gate development-only default credentials.</param>
    /// <param name="timeProvider">UTC time provider.</param>
    /// <param name="logger">Logger instance.</param>
    public SystemDataSeeder(
        SystemDbContext dbContext,
        IPasswordHasher passwordHasher,
        IEnumerable<IMenuSeedProvider> menuProviders,
        IEnumerable<IPermissionDefinitionProvider> permissionProviders,
        IConfiguration configuration,
        IHostEnvironment hostEnvironment,
        TimeProvider timeProvider,
        ILogger<SystemDataSeeder> logger)
    {
        _dbContext = dbContext;
        _passwordHasher = passwordHasher;
        _menuProviders = menuProviders;
        _permissionProviders = permissionProviders;
        _configuration = configuration;
        _hostEnvironment = hostEnvironment;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    /// <inheritdoc />
    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        await EnsureDefaultConfigsAsync(cancellationToken);
        var superAdminRoleId = await EnsureBuiltInRolesAsync(cancellationToken);
        await EnsureDefaultSuperAdminAsync(superAdminRoleId, cancellationToken);
        var validPermissions = IdentityAuthorityGuard.CollectPermissionCodes(_permissionProviders);
        var activeMenuIds = await SyncMenusAsync(validPermissions, cancellationToken);
        await SyncPermissionBindingsAsync(superAdminRoleId, activeMenuIds, validPermissions, cancellationToken);
    }

    private async Task EnsureDefaultConfigsAsync(CancellationToken cancellationToken)
    {
        var defaults = new[]
        {
            SystemConfig.Create("site.name", "ChakraCore", "general", "Default system display name.", isPublic: true),
            SystemConfig.Create("site.initialized", "true", "general", "Indicates system baseline initialization.", isPublic: true),
        };

        var keys = defaults.Select(d => d.Key).ToArray();
        var existingKeys = (await _dbContext.SystemConfigs
            .AsNoTracking()
            .Where(c => keys.Contains(c.Key))
            .Select(c => c.Key)
            .ToListAsync(cancellationToken))
            .ToHashSet(StringComparer.Ordinal);

        var toAdd = defaults.Where(d => !existingKeys.Contains(d.Key)).ToList();
        if (toAdd.Count == 0)
        {
            return;
        }

        _dbContext.SystemConfigs.AddRange(toAdd);
        await _dbContext.SaveChangesAsync(cancellationToken);
    }

    private async Task<long> EnsureBuiltInRolesAsync(CancellationToken cancellationToken)
    {
        var codes = new[] { IdentityRoleCodes.SuperAdmin, IdentityRoleCodes.User };
        var existing = await _dbContext.Roles
            .Where(r => codes.Contains(r.Code))
            .ToListAsync(cancellationToken);

        var superRole = existing.FirstOrDefault(r => r.Code == IdentityRoleCodes.SuperAdmin);
        if (superRole is null)
        {
            superRole = Role.Create(
                IdentityRoleCodes.SuperAdmin,
                "Super Administrator",
                "Built-in unrestricted system administrator role.",
                isSystem: true);
            _dbContext.Roles.Add(superRole);
        }

        if (existing.All(r => r.Code != IdentityRoleCodes.User))
        {
            _dbContext.Roles.Add(Role.Create(
                IdentityRoleCodes.User,
                "Standard User",
                "Default authenticated user role.",
                isSystem: true));
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        return superRole.Id;
    }

    private async Task EnsureDefaultSuperAdminAsync(long superAdminRoleId, CancellationToken cancellationToken)
    {
        var seedEnabled = _configuration.GetValue<bool?>("Identity:SeedAdmin:Enabled");
        if (seedEnabled == false)
        {
            _logger.LogInformation("Default super-admin seeding is disabled via Identity:SeedAdmin:Enabled=false.");
            return;
        }

        var hasActiveAdmin = await _dbContext.Users
            .AsNoTracking()
            .AnyAsync(u => u.IsSuperAdmin && u.IsActive, cancellationToken);
        if (hasActiveAdmin)
        {
            return;
        }

        var username = (_configuration["Identity:SeedAdmin:Username"] ?? "admin").Trim().ToLowerInvariant();
        var usernameExists = await _dbContext.Users
            .IgnoreQueryFilters()
            .AsNoTracking()
            .AnyAsync(u => u.Username == username, cancellationToken);
        if (usernameExists)
        {
            throw new InvalidOperationException(
                $"Cannot seed default super-admin because username '{username}' already exists without active super-admin privileges.");
        }

        var configuredPassword = _configuration["Identity:SeedAdmin:Password"];
        var email = _configuration["Identity:SeedAdmin:Email"];

        string password;
        if (string.IsNullOrWhiteSpace(configuredPassword) || ConfigurationSecrets.IsPlaceholder(configuredPassword))
        {
            if (!_hostEnvironment.IsDevelopment())
            {
                throw new InvalidOperationException(
                    "Identity:SeedAdmin:Password must be explicitly configured (or Identity:SeedAdmin:Enabled set to false) outside Development before seeding.");
            }

            password = "Chakra@2026!";
            _logger.LogWarning(
                "Seeding Development default super-admin '{Username}' with local template password. Override Identity:SeedAdmin:Password for non-local use.",
                username);
        }
        else
        {
            if (!_hostEnvironment.IsDevelopment() && configuredPassword.Length < 8)
            {
                throw new InvalidOperationException(
                    "Identity:SeedAdmin:Password must be at least 8 characters long outside Development.");
            }

            password = configuredPassword;
        }

        await using var tx = await _dbContext.Database.BeginTransactionAsync(cancellationToken);

        var admin = User.Create(
            username,
            _passwordHasher.HashPassword(password),
            "Administrator",
            email,
            avatar: null,
            isSuperAdmin: true,
            _timeProvider.GetUtcNow());

        _dbContext.Users.Add(admin);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _dbContext.UserRoles.Add(new UserRole { UserId = admin.Id, RoleId = superAdminRoleId });
        await _dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
    }

    private async Task<List<long>> SyncMenusAsync(
        IReadOnlySet<string> validPermissions,
        CancellationToken cancellationToken)
    {
        var rawSeeds = _menuProviders.SelectMany(p => p.GetMenuSeeds()).ToList();
        var duplicateCode = rawSeeds
            .GroupBy(m => m.Code.Trim(), StringComparer.Ordinal)
            .FirstOrDefault(g => g.Count() > 1)?.Key;

        if (duplicateCode is not null)
        {
            throw new InvalidOperationException($"Duplicate menu seed code '{duplicateCode}' detected across IMenuSeedProvider registrations.");
        }

        var seedByCode = rawSeeds.ToDictionary(m => m.Code.Trim(), StringComparer.Ordinal);

        // Include soft-deleted menus so deleted seed items are not re-inserted unintentionally.
        var allExisting = await _dbContext.Menus
            .IgnoreQueryFilters()
            .ToListAsync(cancellationToken);

        var existingMenus = allExisting
            .GroupBy(m => m.Code, StringComparer.Ordinal)
            .ToDictionary(
                g => g.Key,
                g => g.OrderBy(m => m.IsDeleted).ThenByDescending(m => m.Id).First(),
                StringComparer.Ordinal);

        ValidateMenuSeedHierarchy(rawSeeds, seedByCode, existingMenus, validPermissions);

        await using var tx = await _dbContext.Database.BeginTransactionAsync(cancellationToken);

        var createdMenus = new List<Menu>();
        foreach (var seed in rawSeeds)
        {
            var code = seed.Code.Trim();
            if (!existingMenus.ContainsKey(code))
            {
                var menu = Menu.Create(
                    code,
                    parentId: null,
                    seed.Title,
                    seed.Type,
                    seed.Path,
                    seed.Component,
                    seed.Icon,
                    seed.PermissionCode,
                    seed.SortOrder);
                _dbContext.Menus.Add(menu);
                createdMenus.Add(menu);
                existingMenus[code] = menu;
            }
        }

        if (createdMenus.Count > 0)
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        foreach (var seed in rawSeeds)
        {
            var code = seed.Code.Trim();
            var menu = existingMenus[code];
            if (menu.IsDeleted)
            {
                continue;
            }

            long? parentId = null;
            if (!string.IsNullOrWhiteSpace(seed.ParentCode))
            {
                var parent = existingMenus[seed.ParentCode.Trim()];
                parentId = parent.IsDeleted ? null : parent.Id;
            }

            menu.SyncStructureFromSeed(
                parentId,
                seed.Type,
                seed.Path,
                seed.Component,
                seed.Icon,
                seed.PermissionCode);
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
        return existingMenus.Values.Where(m => !m.IsDeleted).Select(m => m.Id).ToList();
    }

    private static void ValidateMenuSeedHierarchy(
        List<MenuSeedItem> seedItems,
        Dictionary<string, MenuSeedItem> seedByCode,
        Dictionary<string, Menu> existingMenus,
        IReadOnlySet<string> validPermissions)
    {
        const int maxSeedDepth = 32;

        foreach (var seed in seedItems)
        {
            if (!string.IsNullOrWhiteSpace(seed.PermissionCode)
                && !validPermissions.Contains(seed.PermissionCode.Trim()))
            {
                throw new InvalidOperationException(
                    $"Menu seed '{seed.Code}' references unknown permission code '{seed.PermissionCode}'.");
            }

            if (!string.IsNullOrWhiteSpace(seed.ParentCode))
            {
                var parentCode = seed.ParentCode.Trim();
                if (!seedByCode.ContainsKey(parentCode) && !existingMenus.ContainsKey(parentCode))
                {
                    throw new InvalidOperationException(
                        $"Menu seed '{seed.Code}' references missing ParentCode '{parentCode}'.");
                }
            }
        }

        var parentMap = seedItems.ToDictionary(
            m => m.Code.Trim(),
            m => string.IsNullOrWhiteSpace(m.ParentCode) ? null : m.ParentCode.Trim(),
            StringComparer.Ordinal);

        foreach (var code in parentMap.Keys)
        {
            var visited = new HashSet<string>(StringComparer.Ordinal) { code };
            var current = parentMap[code];
            var depth = 0;

            while (current is not null)
            {
                if (!visited.Add(current))
                {
                    throw new InvalidOperationException($"Cyclic menu seed hierarchy detected involving menu code '{current}'.");
                }

                if (++depth > maxSeedDepth)
                {
                    throw new InvalidOperationException($"Menu seed hierarchy depth exceeds maximum of {maxSeedDepth} levels at '{code}'.");
                }

                current = parentMap.GetValueOrDefault(current);
            }
        }
    }

    private async Task SyncPermissionBindingsAsync(
        long superAdminRoleId,
        List<long> activeMenuIds,
        IReadOnlySet<string> validPermissions,
        CancellationToken cancellationToken)
    {
        await using var tx = await _dbContext.Database.BeginTransactionAsync(cancellationToken);

        var existingPerms = await _dbContext.RolePermissions
            .Where(rp => rp.RoleId == superAdminRoleId)
            .ToListAsync(cancellationToken);

        _dbContext.RolePermissions.RemoveRange(existingPerms.Where(rp => !validPermissions.Contains(rp.PermissionCode)));
        var existingCodes = existingPerms
            .Where(rp => validPermissions.Contains(rp.PermissionCode))
            .Select(rp => rp.PermissionCode)
            .ToHashSet(StringComparer.Ordinal);
        _dbContext.RolePermissions.AddRange(
            validPermissions
                .Where(c => !existingCodes.Contains(c))
                .Select(code => new RolePermission { RoleId = superAdminRoleId, PermissionCode = code }));

        var validMenuSet = activeMenuIds.ToHashSet();
        var existingMenus = await _dbContext.RoleMenus
            .Where(rm => rm.RoleId == superAdminRoleId)
            .ToListAsync(cancellationToken);

        _dbContext.RoleMenus.RemoveRange(existingMenus.Where(rm => !validMenuSet.Contains(rm.MenuId)));
        var existingMenuSet = existingMenus.Select(rm => rm.MenuId).ToHashSet();
        _dbContext.RoleMenus.AddRange(
            activeMenuIds
                .Where(id => !existingMenuSet.Contains(id))
                .Select(menuId => new RoleMenu { RoleId = superAdminRoleId, MenuId = menuId }));

        await _dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);
    }
}
