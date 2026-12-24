namespace Chakra.Modules.System.Infrastructure.Services;

/// <summary>
/// Centralized cache key helpers for the System module.
/// </summary>
internal static class SystemCacheKeys
{
    public const string PublicConfigs = "system:configs:public";

    public static string UserAccess(long userId) => $"system:user:access:{userId}";

    public static string UserPermissions(long userId) => $"system:user:perms:{userId}";

    public static string Config(string normalizedKey) => $"system:config:{normalizedKey}";
}
