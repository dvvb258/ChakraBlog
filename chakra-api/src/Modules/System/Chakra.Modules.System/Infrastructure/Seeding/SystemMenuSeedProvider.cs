using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.Modules.System.Domain.Constants;

namespace Chakra.Modules.System.Infrastructure.Seeding;

/// <summary>
/// Contributes default administrative menu and button seeds for the unified System kernel module.
/// </summary>
public sealed class SystemMenuSeedProvider : IMenuSeedProvider
{
    /// <inheritdoc />
    public IReadOnlyList<MenuSeedItem> GetMenuSeeds() =>
    [
        new("system", null, "System", MenuType.Directory, "/system", Icon: "settings", SortOrder: 100),
        new("system:users", "system", "Users", MenuType.Page, "/system/users", "system/users/index", "users", IdentityPermissions.UserView, 101),
        new("system:users:manage", "system:users", "Manage Users", MenuType.Button, PermissionCode: IdentityPermissions.UserManage, SortOrder: 102),
        new("system:roles", "system", "Roles", MenuType.Page, "/system/roles", "system/roles/index", "key", IdentityPermissions.RoleView, 103),
        new("system:roles:manage", "system:roles", "Manage Roles", MenuType.Button, PermissionCode: IdentityPermissions.RoleManage, SortOrder: 104),
        new("system:menus", "system", "Menus", MenuType.Page, "/system/menus", "system/menus/index", "menu", IdentityPermissions.MenuView, 105),
        new("system:menus:manage", "system:menus", "Manage Menus", MenuType.Button, PermissionCode: IdentityPermissions.MenuManage, SortOrder: 106),
        new("system:configs", "system", "System Configs", MenuType.Page, "/system/configs", "system/configs/index", "sliders", PlatformPermissions.ConfigView, 107),
        new("system:configs:manage", "system:configs", "Manage Configs", MenuType.Button, PermissionCode: PlatformPermissions.ConfigManage, SortOrder: 108),
    ];
}
