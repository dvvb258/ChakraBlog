namespace Chakra.Modules.System.Domain.Constants;

/// <summary>
/// Permission codes declared by the System module.
/// </summary>
public static class SystemPermissions
{
    /// <summary>Allows reading administrative system configuration entries.</summary>
    public const string ConfigView = "system:config:view";

    /// <summary>Allows creating, updating, and deleting system configuration entries.</summary>
    public const string ConfigManage = "system:config:manage";

    /// <summary>Allows viewing user accounts.</summary>
    public const string UserView = "system:user:view";

    /// <summary>Allows creating, updating, disabling, and deleting user accounts.</summary>
    public const string UserManage = "system:user:manage";

    /// <summary>Allows viewing roles and assigned permissions/menus.</summary>
    public const string RoleView = "system:role:view";

    /// <summary>Allows creating, updating, deleting, and assigning permissions/menus to roles.</summary>
    public const string RoleManage = "system:role:manage";

    /// <summary>Allows viewing administrative navigation menus.</summary>
    public const string MenuView = "system:menu:view";

    /// <summary>Allows creating, updating, and deleting navigation menus.</summary>
    public const string MenuManage = "system:menu:manage";

    /// <summary>Allows listing registered system permission definitions.</summary>
    public const string PermissionView = "system:permission:view";
}
