namespace Chakra.Modules.Blog.Application.Articles;

/// <summary>
/// Public summary DTO for article lists, search, and series listings.
/// </summary>
public sealed record ArticleListItemDto
{
    /// <summary>External UUIDv7 identifier.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Article title.</summary>
    public string Title { get; init; } = string.Empty;

    /// <summary>Short summary.</summary>
    public string Summary { get; init; } = string.Empty;

    /// <summary>Estimated reading time in minutes.</summary>
    public int ReadingTime { get; init; }

    /// <summary>Free-form tags.</summary>
    public string[] Tags { get; init; } = [];

    /// <summary>Category public UUIDv7 identifier.</summary>
    public Guid CategoryPublicId { get; init; }

    /// <summary>Category display name.</summary>
    public string CategoryName { get; init; } = string.Empty;

    /// <summary>Optional series public UUIDv7 identifier.</summary>
    public Guid? SeriesPublicId { get; init; }

    /// <summary>Display author name.</summary>
    public string Author { get; init; } = string.Empty;

    /// <summary>Optional fallback cover color.</summary>
    public string CoverColor { get; init; } = string.Empty;

    /// <summary>Optional cover image URL.</summary>
    public string CoverUrl { get; init; } = string.Empty;

    /// <summary>View count.</summary>
    public long Views { get; init; }

    /// <summary>Creation timestamp in UTC.</summary>
    public DateTimeOffset CreatedAt { get; init; }

    /// <summary>Last update timestamp in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>
/// Public full article detail DTO including Markdown body.
/// </summary>
public sealed record ArticleDto
{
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

    /// <summary>Category public UUIDv7 identifier.</summary>
    public Guid CategoryPublicId { get; init; }

    /// <summary>Category display name.</summary>
    public string CategoryName { get; init; } = string.Empty;

    /// <summary>Optional series public UUIDv7 identifier.</summary>
    public Guid? SeriesPublicId { get; init; }

    /// <summary>Display author name.</summary>
    public string Author { get; init; } = string.Empty;

    /// <summary>Optional fallback cover color.</summary>
    public string CoverColor { get; init; } = string.Empty;

    /// <summary>Optional cover image URL.</summary>
    public string CoverUrl { get; init; } = string.Empty;

    /// <summary>View count.</summary>
    public long Views { get; init; }

    /// <summary>Creation timestamp in UTC.</summary>
    public DateTimeOffset CreatedAt { get; init; }

    /// <summary>Last update timestamp in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>
/// Adjacent article link item.
/// </summary>
public sealed record ArticleNeighborItemDto
{
    /// <summary>External UUIDv7 identifier.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Article title.</summary>
    public string Title { get; init; } = string.Empty;
}

/// <summary>
/// Previous and next published articles around a given article.
/// </summary>
public sealed record ArticleNeighborsDto(ArticleNeighborItemDto? Prev, ArticleNeighborItemDto? Next);

/// <summary>
/// Tag name with published article count.
/// </summary>
public sealed record TagItemDto(string Name, long Count);
