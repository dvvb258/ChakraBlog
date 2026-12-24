namespace Chakra.BuildingBlocks.Core.Domain;

/// <summary>
/// Full auditable entity base class with UTC audit metadata, soft-delete tracking, and optimistic concurrency version.
/// </summary>
public abstract class AuditableEntity : Entity
{
    /// <summary>
    /// Creation timestamp in UTC.
    /// </summary>
    public DateTimeOffset CreatedAt { get; protected set; }

    /// <summary>
    /// Identifier of the user who created the entity, if authenticated.
    /// </summary>
    public long? CreatedBy { get; protected set; }

    /// <summary>
    /// Last modification timestamp in UTC.
    /// </summary>
    public DateTimeOffset UpdatedAt { get; protected set; }

    /// <summary>
    /// Identifier of the user who last modified the entity, if authenticated.
    /// </summary>
    public long? UpdatedBy { get; protected set; }

    /// <summary>
    /// Indicates whether the entity has been soft-deleted.
    /// </summary>
    public bool IsDeleted { get; protected set; }

    /// <summary>
    /// Soft-deletion timestamp in UTC.
    /// </summary>
    public DateTimeOffset? DeletedAt { get; protected set; }

    /// <summary>
    /// Identifier of the user who soft-deleted the entity, if authenticated.
    /// </summary>
    public long? DeletedBy { get; protected set; }

    /// <summary>
    /// Optimistic concurrency version incremented on modification.
    /// </summary>
    public int Version { get; protected set; }

    /// <summary>
    /// Initializes a new instance of the <see cref="AuditableEntity"/> class.
    /// </summary>
    protected AuditableEntity()
    {
    }

    /// <summary>
    /// Initializes a new instance of the <see cref="AuditableEntity"/> class with an explicit identifier.
    /// </summary>
    /// <param name="id">Entity identifier.</param>
    protected AuditableEntity(long id)
        : base(id)
    {
    }

    /// <summary>
    /// Initializes creation and modification audit fields explicitly for new entities.
    /// </summary>
    /// <param name="utcNow">Current UTC timestamp.</param>
    /// <param name="actorId">Optional acting user identifier.</param>
    public void StampCreated(DateTimeOffset utcNow, long? actorId = null)
    {
        CreatedAt = utcNow;
        CreatedBy = actorId;
        UpdatedAt = utcNow;
        UpdatedBy = actorId;
        Version = 1;
    }

    /// <summary>
    /// Updates modification audit fields and increments the optimistic concurrency version.
    /// </summary>
    /// <param name="utcNow">Current UTC timestamp.</param>
    /// <param name="actorId">Optional acting user identifier.</param>
    public void StampUpdated(DateTimeOffset utcNow, long? actorId = null)
    {
        UpdatedAt = utcNow;
        UpdatedBy = actorId;
        Version++;
    }

    /// <summary>
    /// Marks the entity as soft-deleted and stamps deletion metadata.
    /// </summary>
    /// <param name="utcNow">Current UTC timestamp supplied by <see cref="TimeProvider"/>.</param>
    /// <param name="actorId">Optional acting user identifier.</param>
    public virtual void SoftDelete(DateTimeOffset utcNow, long? actorId = null)
    {
        IsDeleted = true;
        DeletedAt = utcNow;
        DeletedBy = actorId;
        UpdatedAt = utcNow;
        UpdatedBy = actorId;
        Version++;
    }

    /// <summary>
    /// Restores a previously soft-deleted entity.
    /// </summary>
    /// <param name="utcNow">Optional UTC timestamp.</param>
    /// <param name="actorId">Optional acting user identifier.</param>
    public virtual void Restore(DateTimeOffset? utcNow = null, long? actorId = null)
    {
        IsDeleted = false;
        DeletedAt = null;
        DeletedBy = null;
        if (utcNow.HasValue)
        {
            UpdatedAt = utcNow.Value;
            UpdatedBy = actorId;
            Version++;
        }
    }

    /// <summary>
    /// Hydrates persisted audit metadata when materializing from Dapper records.
    /// </summary>
    /// <param name="id">Entity identifier.</param>
    /// <param name="createdAt">Creation timestamp.</param>
    /// <param name="createdBy">Creator identifier.</param>
    /// <param name="updatedAt">Last update timestamp.</param>
    /// <param name="updatedBy">Updater identifier.</param>
    /// <param name="isDeleted">Soft-delete flag.</param>
    /// <param name="deletedAt">Deletion timestamp.</param>
    /// <param name="deletedBy">Deleter identifier.</param>
    /// <param name="version">Optimistic concurrency version.</param>
    public void HydrateAudit(
        long id,
        DateTimeOffset createdAt,
        long? createdBy,
        DateTimeOffset updatedAt,
        long? updatedBy,
        bool isDeleted,
        DateTimeOffset? deletedAt,
        long? deletedBy,
        int version)
    {
        Id = id;
        CreatedAt = createdAt;
        CreatedBy = createdBy;
        UpdatedAt = updatedAt;
        UpdatedBy = updatedBy;
        IsDeleted = isDeleted;
        DeletedAt = deletedAt;
        DeletedBy = deletedBy;
        Version = version;
    }
}
