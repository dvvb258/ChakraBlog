using Chakra.BuildingBlocks.Core.Domain;
using Chakra.Modules.Blog.Domain.Enums;

namespace Chakra.Modules.Blog.Domain.Entities;

/// <summary>
/// Blog article entity stored in <c>blog.articles</c>.
/// Uses auto-increment <see cref="Entity.Id"/> internally and UUIDv7 <see cref="PublicId"/> externally.
/// </summary>
public sealed class Article : AuditableEntity
{
    /// <summary>External time-ordered UUIDv7 identifier.</summary>
    public Guid PublicId { get; private set; }

    /// <summary>Article title.</summary>
    public string Title { get; private set; } = string.Empty;

    /// <summary>Markdown article content.</summary>
    public string Content { get; private set; } = string.Empty;

    /// <summary>Short summary for listings and SEO.</summary>
    public string Summary { get; private set; } = string.Empty;

    /// <summary>Estimated reading time in minutes.</summary>
    public int ReadingTime { get; private set; }

    /// <summary>Free-form tags.</summary>
    public string[] Tags { get; private set; } = [];

    /// <summary>Internal category identifier.</summary>
    public long CategoryId { get; private set; }

    /// <summary>Optional internal series identifier.</summary>
    public long? SeriesId { get; private set; }

    /// <summary>Display author name.</summary>
    public string Author { get; private set; } = string.Empty;

    /// <summary>Optional fallback cover accent color.</summary>
    public string CoverColor { get; private set; } = string.Empty;

    /// <summary>Optional cover image URL.</summary>
    public string CoverUrl { get; private set; } = string.Empty;

    /// <summary>Cumulative view counter.</summary>
    public long Views { get; private set; }

    /// <summary>Publication status.</summary>
    public ArticleStatus Status { get; private set; } = ArticleStatus.Published;

    /// <summary>Logical reference to <c>system.users.id</c> (no cross-schema FK).</summary>
    public long? CreatedByUserId { get; private set; }

    /// <summary>Optional source URL for deduplicating imported articles.</summary>
    public string? SourceLink { get; private set; }

    private Article()
    {
    }
}
