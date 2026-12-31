namespace Chakra.Modules.Blog.Application.Articles.Admin;

/// <summary>
/// Admin article list row DTO (omits full Markdown <c>content</c> to keep listings lightweight).
/// </summary>
public sealed record AdminArticleListItemDto
{
    /// <summary>Internal identity ID.</summary>
    public long Id { get; init; }

    /// <summary>External UUIDv7 identifier.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Article title.</summary>
    public string Title { get; init; } = string.Empty;

    /// <summary>Estimated reading time in minutes.</summary>
    public int ReadingTime { get; init; }

    /// <summary>Free-form tags.</summary>
    public string[] Tags { get; init; } = [];

    /// <summary>Category internal ID.</summary>
    public long CategoryId { get; init; }

    /// <summary>Category display name.</summary>
    public string CategoryName { get; init; } = string.Empty;

    /// <summary>Optional series internal ID.</summary>
    public long? SeriesId { get; init; }

    /// <summary>Optional series display name.</summary>
    public string? SeriesName { get; init; }

    /// <summary>Display author name.</summary>
    public string Author { get; init; } = string.Empty;

    /// <summary>View count.</summary>
    public long Views { get; init; }

    /// <summary>Optimistic concurrency version.</summary>
    public int Version { get; init; }

    /// <summary>Creation timestamp in UTC.</summary>
    public DateTimeOffset CreatedAt { get; init; }

    /// <summary>Last update timestamp in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>
/// Admin full article detail DTO including Markdown body and read-only AI source link.
/// </summary>
public sealed record AdminArticleDto
{
    /// <summary>Internal identity ID.</summary>
    public long Id { get; init; }

    /// <summary>External UUIDv7 identifier.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Article title.</summary>
    public string Title { get; init; } = string.Empty;

    /// <summary>Markdown content.</summary>
    public string Content { get; init; } = string.Empty;

    /// <summary>Short summary.</summary>
    public string Summary { get; init; } = string.Empty;

    /// <summary>Estimated reading time in minutes.</summary>
    public int ReadingTime { get; init; }

    /// <summary>Free-form tags.</summary>
    public string[] Tags { get; init; } = [];

    /// <summary>Category internal ID.</summary>
    public long CategoryId { get; init; }

    /// <summary>Category display name.</summary>
    public string CategoryName { get; init; } = string.Empty;

    /// <summary>Optional series internal ID.</summary>
    public long? SeriesId { get; init; }

    /// <summary>Optional series display name.</summary>
    public string? SeriesName { get; init; }

    /// <summary>Display author name.</summary>
    public string Author { get; init; } = string.Empty;

    /// <summary>View count.</summary>
    public long Views { get; init; }

    /// <summary>Read-only source URL for AI-imported articles.</summary>
    public string? SourceLink { get; init; }

    /// <summary>Optimistic concurrency version.</summary>
    public int Version { get; init; }

    /// <summary>Creation timestamp in UTC.</summary>
    public DateTimeOffset CreatedAt { get; init; }

    /// <summary>Last update timestamp in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; init; }
}
