using Chakra.BuildingBlocks.Core.Domain;

namespace Chakra.Modules.Blog.Domain.Entities;

/// <summary>
/// Blog article entity stored in <c>blog.articles</c>.
/// Uses auto-increment <see cref="Entity.Id"/> internally and UUIDv7 <see cref="PublicId"/> externally.
/// </summary>
public sealed class Article : AuditableEntity
{
    /// <summary>Maximum number of tags per article.</summary>
    public const int MaxTags = 3;

    /// <summary>Maximum character length per tag.</summary>
    public const int MaxTagLength = 40;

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

    /// <summary>Cumulative view counter.</summary>
    public long Views { get; private set; }

    /// <summary>Optional source URL for deduplicating AI-imported articles.</summary>
    public string? SourceLink { get; private set; }

    private Article()
    {
    }

    /// <summary>
    /// Creates a new article with a UUIDv7 public identifier.
    /// Callers must pass <paramref name="actorId"/> explicitly because <c>AuditSaveChangesInterceptor</c>
    /// skips <see cref="AuditableEntity.StampCreated"/> when <see cref="AuditableEntity.CreatedAt"/> is already set.
    /// </summary>
    public static Article Create(
        string title,
        string content,
        string summary,
        IEnumerable<string>? tags,
        long categoryId,
        long? seriesId,
        string? author,
        string? sourceLink,
        long? actorId,
        DateTimeOffset utcNow)
    {
        var entity = new Article
        {
            PublicId = Guid.CreateVersion7(utcNow),
            Title = title.Trim(),
            Content = content,
            Summary = (summary ?? string.Empty).Trim(),
            ReadingTime = CalculateReadingTime(content),
            Tags = NormalizeTags(tags),
            CategoryId = categoryId,
            SeriesId = seriesId,
            Author = (author ?? string.Empty).Trim(),
            SourceLink = string.IsNullOrWhiteSpace(sourceLink) ? null : sourceLink.Trim(),
        };
        entity.StampCreated(utcNow, actorId);
        return entity;
    }

    /// <summary>
    /// Updates editable article fields while preserving <see cref="PublicId"/>, <see cref="Views"/>, and <see cref="SourceLink"/>.
    /// </summary>
    public void Update(
        string title,
        string content,
        string summary,
        IEnumerable<string>? tags,
        long categoryId,
        long? seriesId,
        string? author)
    {
        Title = title.Trim();
        Content = content;
        Summary = (summary ?? string.Empty).Trim();
        ReadingTime = CalculateReadingTime(content);
        Tags = NormalizeTags(tags);
        CategoryId = categoryId;
        SeriesId = seriesId;
        Author = (author ?? string.Empty).Trim();
    }

    /// <summary>Estimates reading time in minutes at 350 characters per minute.</summary>
    public static int CalculateReadingTime(string content)
    {
        if (string.IsNullOrWhiteSpace(content))
        {
            return 1;
        }

        return Math.Max(1, (int)Math.Ceiling(content.Length / 350.0));
    }

    /// <summary>Trims, deduplicates, and caps article tags at 3 entries (defensive cleanup for AI output).</summary>
    public static string[] NormalizeTags(IEnumerable<string>? tags)
    {
        if (tags is null)
        {
            return [];
        }

        return tags
            .Select(t => t?.Trim() ?? string.Empty)
            .Where(t => t.Length > 0)
            .Select(t => t.Length > MaxTagLength ? t[..MaxTagLength] : t)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(MaxTags)
            .ToArray();
    }
}
