using Chakra.BuildingBlocks.Core.Domain;
using Chakra.BuildingBlocks.Core.Exceptions;

namespace Chakra.Modules.System.Domain.Entities;

/// <summary>
/// Dynamic platform configuration entry stored in <c>system.system_configs</c>.
/// </summary>
public sealed class SystemConfig : AuditableEntity, IAggregateRoot
{
    /// <summary>
    /// Unique configuration key (e.g., <c>site.title</c>).
    /// </summary>
    public string Key { get; private set; } = string.Empty;

    /// <summary>
    /// Configuration value payload.
    /// </summary>
    public string Value { get; private set; } = string.Empty;

    /// <summary>
    /// Logical configuration group (e.g., <c>general</c>, <c>security</c>).
    /// </summary>
    public string Group { get; private set; } = "general";

    /// <summary>
    /// Optional human-readable description.
    /// </summary>
    public string? Description { get; private set; }

    /// <summary>
    /// Whether this entry may be exposed via public unauthenticated endpoints.
    /// </summary>
    public bool IsPublic { get; private set; }

    private SystemConfig()
    {
    }

    /// <summary>
    /// Creates a new configuration entry.
    /// </summary>
    /// <param name="key">Unique configuration key.</param>
    /// <param name="value">Configuration value.</param>
    /// <param name="group">Logical group name.</param>
    /// <param name="description">Optional description.</param>
    /// <param name="isPublic">Public visibility flag.</param>
    /// <returns>A newly initialized <see cref="SystemConfig"/>.</returns>
    public static SystemConfig Create(
        string key,
        string value,
        string group = "general",
        string? description = null,
        bool isPublic = false)
    {
        return new SystemConfig
        {
            Key = NormalizeKey(key),
            Value = value ?? string.Empty,
            Group = NormalizeGroup(group),
            Description = description?.Trim(),
            IsPublic = isPublic,
        };
    }

    /// <summary>
    /// Rehydrates a <see cref="SystemConfig"/> from persisted storage.
    /// </summary>
    /// <param name="id">Config ID.</param>
    /// <param name="key">Config key.</param>
    /// <param name="value">Config value.</param>
    /// <param name="group">Config group.</param>
    /// <param name="description">Description.</param>
    /// <param name="isPublic">Public flag.</param>
    /// <param name="createdAt">Created UTC timestamp.</param>
    /// <param name="createdBy">Creator ID.</param>
    /// <param name="updatedAt">Updated UTC timestamp.</param>
    /// <param name="updatedBy">Updater ID.</param>
    /// <param name="isDeleted">Soft-delete flag.</param>
    /// <param name="deletedAt">Deleted UTC timestamp.</param>
    /// <param name="deletedBy">Deleter ID.</param>
    /// <param name="version">Concurrency version.</param>
    /// <returns>Rehydrated <see cref="SystemConfig"/>.</returns>
    public static SystemConfig Rehydrate(
        long id,
        string key,
        string value,
        string group,
        string? description,
        bool isPublic,
        DateTimeOffset createdAt,
        long? createdBy,
        DateTimeOffset updatedAt,
        long? updatedBy,
        bool isDeleted,
        DateTimeOffset? deletedAt,
        long? deletedBy,
        int version)
    {
        var config = new SystemConfig
        {
            Key = key,
            Value = value,
            Group = group,
            Description = description,
            IsPublic = isPublic,
        };
        config.HydrateAudit(id, createdAt, createdBy, updatedAt, updatedBy, isDeleted, deletedAt, deletedBy, version);
        return config;
    }

    /// <summary>
    /// Updates configuration fields.
    /// </summary>
    /// <param name="value">Updated value.</param>
    /// <param name="group">Updated logical group.</param>
    /// <param name="description">Updated description.</param>
    /// <param name="isPublic">Updated public visibility flag.</param>
    public void Update(string value, string group, string? description, bool isPublic)
    {
        Value = value ?? string.Empty;
        Group = NormalizeGroup(group);
        Description = description?.Trim();
        IsPublic = isPublic;
    }

    private static string NormalizeKey(string key)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            throw new DomainException("Configuration key must not be empty.", "SYSTEM.CONFIG_KEY_EMPTY");
        }

        return key.Trim();
    }

    private static string NormalizeGroup(string group)
    {
        return string.IsNullOrWhiteSpace(group) ? "general" : group.Trim();
    }
}
