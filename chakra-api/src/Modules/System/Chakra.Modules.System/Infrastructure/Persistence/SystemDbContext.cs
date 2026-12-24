using Chakra.BuildingBlocks.Infrastructure.Persistence;
using Chakra.Modules.System.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.System.Infrastructure.Persistence;

/// <summary>
/// EF Core context for the <c>system</c> schema (runtime CRUD only; DDL remains managed by DbUp SQL scripts).
/// </summary>
/// <param name="options">Configured DbContext options.</param>
public sealed class SystemDbContext(DbContextOptions<SystemDbContext> options)
    : ChakraDbContextBase(options, "system")
{
    /// <summary>Users stored in <c>system.users</c>.</summary>
    public DbSet<User> Users => Set<User>();

    /// <summary>Roles stored in <c>system.roles</c>.</summary>
    public DbSet<Role> Roles => Set<Role>();

    /// <summary>Menus stored in <c>system.menus</c>.</summary>
    public DbSet<Menu> Menus => Set<Menu>();

    /// <summary>System configs stored in <c>system.system_configs</c>.</summary>
    public DbSet<SystemConfig> SystemConfigs => Set<SystemConfig>();

    /// <summary>Rotating refresh tokens stored in <c>system.refresh_tokens</c>.</summary>
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    /// <summary>User-role assignments stored in <c>system.user_roles</c>.</summary>
    public DbSet<UserRole> UserRoles => Set<UserRole>();

    /// <summary>Role-menu bindings stored in <c>system.role_menus</c>.</summary>
    public DbSet<RoleMenu> RoleMenus => Set<RoleMenu>();

    /// <summary>Role-permission grants stored in <c>system.role_permissions</c>.</summary>
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(b =>
        {
            b.ToTable("users");
            b.Property(x => x.Username).HasMaxLength(64);
            b.Property(x => x.PasswordHash).HasMaxLength(512);
            b.Property(x => x.Nickname).HasMaxLength(128);
            b.Property(x => x.Email).HasMaxLength(254);
            b.Property(x => x.Avatar).HasMaxLength(512);
        });

        modelBuilder.Entity<Role>(b =>
        {
            b.ToTable("roles");
            b.Property(x => x.Code).HasMaxLength(64);
            b.Property(x => x.Name).HasMaxLength(128);
            b.Property(x => x.Description).HasMaxLength(512);
        });

        modelBuilder.Entity<Menu>(b =>
        {
            b.ToTable("menus");
            b.Property(x => x.Code).HasMaxLength(128);
            b.Property(x => x.Title).HasMaxLength(128);
            b.Property(x => x.Type).HasConversion<int>();
            b.Property(x => x.Path).HasMaxLength(256);
            b.Property(x => x.Component).HasMaxLength(256);
            b.Property(x => x.Icon).HasMaxLength(64);
            b.Property(x => x.PermissionCode).HasMaxLength(128);
        });

        modelBuilder.Entity<SystemConfig>(b =>
        {
            b.ToTable("system_configs");
            b.Property(x => x.Key).HasMaxLength(128);
            b.Property(x => x.Value).HasMaxLength(4000);
            b.Property(x => x.Group).HasColumnName("group").HasMaxLength(64);
            b.Property(x => x.Description).HasMaxLength(512);
        });

        modelBuilder.Entity<RefreshToken>(b =>
        {
            b.ToTable("refresh_tokens");
            b.Ignore(x => x.IsRevoked);
            b.Property(x => x.TokenHash).HasMaxLength(128);
            b.Property(x => x.ReplacedByTokenHash).HasMaxLength(128);
            b.Property(x => x.RevokeReason).HasMaxLength(128);
            b.Property(x => x.Version).IsConcurrencyToken();
        });

        modelBuilder.Entity<UserRole>(b =>
        {
            b.ToTable("user_roles");
            b.HasKey(x => x.Id);
            b.Property(x => x.Id).ValueGeneratedOnAdd();
        });

        modelBuilder.Entity<RoleMenu>(b =>
        {
            b.ToTable("role_menus");
            b.HasKey(x => x.Id);
            b.Property(x => x.Id).ValueGeneratedOnAdd();
        });

        modelBuilder.Entity<RolePermission>(b =>
        {
            b.ToTable("role_permissions");
            b.HasKey(x => x.Id);
            b.Property(x => x.Id).ValueGeneratedOnAdd();
            b.Property(x => x.PermissionCode).HasMaxLength(128);
        });
    }
}
