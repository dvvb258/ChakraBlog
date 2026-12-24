namespace Chakra.Modules.System.Domain.Constants;

/// <summary>
/// Permission codes declared by the System module.
/// </summary>
public static class PlatformPermissions
{
    /// <summary>
    /// Allows reading administrative system configuration entries.
    /// </summary>
    public const string ConfigView = "system:config:view";

    /// <summary>
    /// Allows creating, updating, and deleting system configuration entries.
    /// </summary>
    public const string ConfigManage = "system:config:manage";
}
