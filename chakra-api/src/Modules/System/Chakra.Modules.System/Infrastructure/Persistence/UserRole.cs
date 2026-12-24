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
