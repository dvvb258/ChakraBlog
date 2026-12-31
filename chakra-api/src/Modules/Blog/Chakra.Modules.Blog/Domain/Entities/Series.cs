using Chakra.BuildingBlocks.Core.Domain;

namespace Chakra.Modules.Blog.Domain.Entities;

/// <summary>
/// Article series/column entity stored in <c>blog.series</c>.
/// </summary>
public sealed class Series : AuditableEntity
{
    /// <summary>External time-ordered UUIDv7 identifier.</summary>
    public Guid PublicId { get; private set; }

    /// <summary>Series title.</summary>
    public string Name { get; private set; } = string.Empty;

    /// <summary>Series description.</summary>
    public string Description { get; private set; } = string.Empty;

    /// <summary>Cover image URL.</summary>
    public string CoverUrl { get; private set; } = string.Empty;

    /// <summary>Optional hex theme color token.</summary>
    public string Theme { get; private set; } = string.Empty;

    /// <summary>Author display name.</summary>
    public string Author { get; private set; } = string.Empty;

    private Series()
    {
    }

    /// <summary>Creates a new series with a generated UUIDv7 public identifier.</summary>
    public static Series Create(
        string name,
        string? description,
        string? coverUrl,
        string? theme,
        string? author,
        DateTimeOffset utcNow,
        long? actorId = null)
    {
        var entity = new Series
        {
            PublicId = Guid.CreateVersion7(utcNow),
            Name = name.Trim(),
            Description = (description ?? string.Empty).Trim(),
            CoverUrl = (coverUrl ?? string.Empty).Trim(),
            Theme = (theme ?? string.Empty).Trim(),
            Author = (author ?? string.Empty).Trim(),
        };
        entity.StampCreated(utcNow, actorId);
        return entity;
    }

    /// <summary>Updates mutable series fields.</summary>
    public void Update(
        string name,
        string? description,
        string? coverUrl,
        string? theme,
        string? author)
    {
        Name = name.Trim();
        Description = (description ?? string.Empty).Trim();
        CoverUrl = (coverUrl ?? string.Empty).Trim();
        Theme = (theme ?? string.Empty).Trim();
        Author = (author ?? string.Empty).Trim();
    }
}
