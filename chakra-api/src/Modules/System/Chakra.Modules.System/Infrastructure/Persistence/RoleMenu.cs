namespace Chakra.Modules.System.Infrastructure.Persistence;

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
