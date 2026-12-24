using Chakra.BuildingBlocks.Core.Domain;
using Chakra.BuildingBlocks.Core.Exceptions;

namespace Chakra.Modules.System.Domain.Entities;

/// <summary>
/// RBAC role aggregate stored in <c>system.roles</c>.
/// </summary>
public sealed class Role : AuditableEntity, IAggregateRoot
{
    /// <summary>Unique stable role code (e.g., <c>super_admin</c>, <c>editor</c>).</summary>
    public string Code { get; private set; } = string.Empty;

    /// <summary>Display name.</summary>
    public string Name { get; private set; } = string.Empty;

    /// <summary>Optional description.</summary>
    public string? Description { get; private set; }

    /// <summary>Indicates whether the role is built-in and protected from deletion.</summary>
    public bool IsSystem { get; private set; }

    private Role()
    {
    }

    /// <summary>
    /// Creates a new role aggregate.
    /// </summary>
    /// <param name="code">Unique role code.</param>
    /// <param name="name">Display name.</param>
    /// <param name="description">Optional description.</param>
    /// <param name="isSystem">Whether protected as a built-in system role.</param>
    /// <returns>Initialized <see cref="Role"/>.</returns>
    public static Role Create(string code, string name, string? description = null, bool isSystem = false)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            throw new DomainException("Role code must not be empty.", "SYSTEM.ROLE_CODE_EMPTY");
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new DomainException("Role name must not be empty.", "SYSTEM.ROLE_NAME_EMPTY");
        }

        return new Role
        {
            Code = code.Trim().ToLowerInvariant(),
            Name = name.Trim(),
            Description = description?.Trim(),
            IsSystem = isSystem,
        };
    }

    /// <summary>
    /// Rehydrates a <see cref="Role"/> from persisted storage.
    /// </summary>
    /// <param name="id">Role ID.</param>
    /// <param name="code">Role code.</param>
    /// <param name="name">Role name.</param>
    /// <param name="description">Role description.</param>
    /// <param name="isSystem">Built-in flag.</param>
    /// <param name="createdAt">Created UTC timestamp.</param>
    /// <param name="createdBy">Creator ID.</param>
    /// <param name="updatedAt">Updated UTC timestamp.</param>
    /// <param name="updatedBy">Updater ID.</param>
    /// <param name="isDeleted">Soft-delete flag.</param>
    /// <param name="deletedAt">Deleted UTC timestamp.</param>
    /// <param name="deletedBy">Deleter ID.</param>
    /// <param name="version">Concurrency version.</param>
    /// <returns>Rehydrated <see cref="Role"/>.</returns>
    public static Role Rehydrate(
        long id,
        string code,
        string name,
        string? description,
        bool isSystem,
        DateTimeOffset createdAt,
        long? createdBy,
        DateTimeOffset updatedAt,
        long? updatedBy,
        bool isDeleted,
        DateTimeOffset? deletedAt,
        long? deletedBy,
        int version)
    {
        var role = new Role
        {
            Code = code,
            Name = name,
            Description = description,
            IsSystem = isSystem,
        };
        role.HydrateAudit(id, createdAt, createdBy, updatedAt, updatedBy, isDeleted, deletedAt, deletedBy, version);
        return role;
    }

    /// <summary>
    /// Updates role display metadata.
    /// </summary>
    /// <param name="name">Updated display name.</param>
    /// <param name="description">Updated description.</param>
    public void Update(string name, string? description)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new DomainException("Role name must not be empty.", "SYSTEM.ROLE_NAME_EMPTY");
        }

        Name = name.Trim();
        Description = description?.Trim();
    }

    /// <inheritdoc />
    public override void SoftDelete(DateTimeOffset utcNow, long? actorId = null)
    {
        if (IsSystem)
        {
            throw new DomainException("Built-in system roles cannot be deleted.", "SYSTEM.SYSTEM_ROLE_LOCKED");
        }

        base.SoftDelete(utcNow, actorId);
    }
}
