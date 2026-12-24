using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Constants;
using Chakra.Modules.System.Domain.Constants;

namespace Chakra.Modules.System.Infrastructure.Seeding;

/// <summary>
/// Declares RBAC permission metadata owned by the unified System kernel module.
/// </summary>
public sealed class SystemPermissionProvider : IPermissionDefinitionProvider
{
    /// <inheritdoc />
    public IReadOnlyList<PermissionMetadata> GetPermissions() =>
    [
        new(SystemPermissions.ConfigView, "View System Configs", "System", "Read system configuration parameters."),
        new(SystemPermissions.ConfigManage, "Manage System Configs", "System", "Create, update, and delete system configuration parameters."),
        new(SystemPermissions.UserView, "View Users", "System", "List and inspect user accounts."),
        new(SystemPermissions.UserManage, "Manage Users", "System", "Create, update, disable, assign roles, and delete users."),
        new(SystemPermissions.RoleView, "View Roles", "System", "List roles and inspect role permissions/menus."),
        new(SystemPermissions.RoleManage, "Manage Roles", "System", "Create, update, delete roles and assign permissions or menus."),
        new(SystemPermissions.MenuView, "View Menus", "System", "List navigation menus and action buttons."),
        new(SystemPermissions.MenuManage, "Manage Menus", "System", "Create, update, and delete navigation menus."),
        new(SystemPermissions.PermissionView, "View Permissions", "System", "List registered permission definitions."),
    ];
}
