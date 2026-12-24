namespace Chakra.Modules.System.Infrastructure.Persistence;

/// <summary>
/// Scalar join entity mapping <c>system.user_roles</c>.
/// </summary>
public sealed class UserRole
{
    /// <summary>Surrogate identity key.</summary>
    public long Id { get; set; }

    /// <summary>User identifier.</summary>
    public long UserId { get; set; }

    /// <summary>Role identifier.</summary>
    public long RoleId { get; set; }
}

/// <summary>
/// Scalar join entity mapping <c>system.role_menus</c>.
/// </summary>
public sealed class RoleMenu
{
    /// <summary>Surrogate identity key.</summary>
    public long Id { get; set; }

    /// <summary>Role identifier.</summary>
    public long RoleId { get; set; }

    /// <summary>Menu identifier.</summary>
    public long MenuId { get; set; }
}

/// <summary>
/// Scalar join entity mapping <c>system.role_permissions</c>.
/// </summary>
public sealed class RolePermission
{
    /// <summary>Surrogate identity key.</summary>
    public long Id { get; set; }

    /// <summary>Role identifier.</summary>
    public long RoleId { get; set; }

    /// <summary>Permission code.</summary>
    public string PermissionCode { get; set; } = string.Empty;
}
