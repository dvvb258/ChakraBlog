namespace Chakra.BuildingBlocks.Core.Domain;

/// <summary>
/// Lightweight base class for domain entities with database-assigned <see cref="long"/> identifiers.
/// </summary>
public abstract class Entity
{
    /// <summary>
    /// Entity identifier.
    /// </summary>
    public long Id { get; protected internal set; }

    /// <summary>
    /// Initializes a new instance of the <see cref="Entity"/> class.
    /// </summary>
    protected Entity()
    {
    }

    /// <summary>
    /// Initializes a new instance of the <see cref="Entity"/> class with an explicit identifier.
    /// </summary>
    /// <param name="id">Entity identifier.</param>
    protected Entity(long id)
    {
        Id = id;
    }
}
