using Chakra.BuildingBlocks.Core.Domain;

namespace Chakra.Modules.Blog.Domain.Entities;

/// <summary>
/// Article category entity stored in <c>blog.categories</c>.
/// </summary>
public sealed class Category : AuditableEntity
{
    /// <summary>External time-ordered UUIDv7 identifier.</summary>
    public Guid PublicId { get; private set; }

    /// <summary>Display name.</summary>
    public string Name { get; private set; } = string.Empty;

    /// <summary>Display sort order (ascending).</summary>
    public int Sort { get; private set; }

    private Category()
    {
    }

    /// <summary>Creates a new category with a generated UUIDv7 public identifier.</summary>
    public static Category Create(string name, int sort, DateTimeOffset utcNow, long? actorId = null)
    {
        var entity = new Category
        {
            PublicId = Guid.CreateVersion7(utcNow),
            Name = name.Trim(),
            Sort = sort,
        };
        entity.StampCreated(utcNow, actorId);
        return entity;
    }

    /// <summary>Updates mutable category fields.</summary>
    public void Update(string name, int sort)
    {
        Name = name.Trim();
        Sort = sort;
    }
}
