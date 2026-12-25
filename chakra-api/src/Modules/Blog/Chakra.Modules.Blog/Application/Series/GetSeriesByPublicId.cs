using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Application.Articles;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Domain.Enums;
using Dapper;

namespace Chakra.Modules.Blog.Application.Series;

/// <summary>
/// Public series detail DTO including its published articles.
/// </summary>
public sealed record SeriesDetailDto
{
    /// <summary>External UUIDv7 identifier.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Series name.</summary>
    public string Name { get; init; } = string.Empty;

    /// <summary>Series description.</summary>
    public string Description { get; init; } = string.Empty;

    /// <summary>Cover image URL.</summary>
    public string CoverUrl { get; init; } = string.Empty;

    /// <summary>Theme token.</summary>
    public string Theme { get; init; } = string.Empty;

    /// <summary>Author display name.</summary>
    public string Author { get; init; } = string.Empty;

    /// <summary>Creation timestamp in UTC.</summary>
    public DateTimeOffset CreatedAt { get; init; }

    /// <summary>Last update timestamp in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; init; }

    /// <summary>Published articles belonging to this series.</summary>
    public IReadOnlyList<ArticleListItemDto> Articles { get; init; } = [];
}

/// <summary>
/// Queries a single series and its published articles by <paramref name="PublicId"/>.
/// </summary>
public sealed record GetSeriesByPublicIdQuery(Guid PublicId) : IQuery<Result<SeriesDetailDto>>;

/// <summary>
/// Handles <see cref="GetSeriesByPublicIdQuery"/>.
/// </summary>
public sealed class GetSeriesByPublicIdHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetSeriesByPublicIdQuery, Result<SeriesDetailDto>>
{
    /// <inheritdoc />
    public async Task<Result<SeriesDetailDto>> Handle(
        GetSeriesByPublicIdQuery request,
        CancellationToken cancellationToken)
    {
        const string seriesSql = """
            SELECT id, public_id, name, description, cover_url, theme, author, created_at, updated_at
            FROM blog.series
            WHERE public_id = @publicId AND is_del = false
            LIMIT 1;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var series = await connection.QuerySingleOrDefaultAsync<SeriesRow>(
            new CommandDefinition(seriesSql, new { publicId = request.PublicId }, cancellationToken: cancellationToken));

        if (series is null)
        {
            return Result<SeriesDetailDto>.NotFound(BlogErrorCodes.SeriesNotFound, "Series not found.");
        }

        const string articlesSql = """
            SELECT
                a.public_id,
                a.title,
                a.summary,
                a.reading_time,
                a.tags,
                c.public_id AS category_public_id,
                c.name AS category_name,
                @seriesPublicId AS series_public_id,
                a.author,
                a.cover_color,
                a.cover_url,
                a.views,
                a.created_at,
                a.updated_at
            FROM blog.articles a
            INNER JOIN blog.categories c ON c.id = a.category_id AND c.is_del = false
            WHERE a.series_id = @seriesId
              AND a.is_del = false
              AND a.status = @publishedStatus
            ORDER BY a.created_at ASC, a.id ASC;
            """;

        var articles = (await connection.QueryAsync<ArticleListItemDto>(
            new CommandDefinition(
                articlesSql,
                new
                {
                    seriesId = series.Id,
                    seriesPublicId = series.PublicId,
                    publishedStatus = (int)ArticleStatus.Published,
                },
                cancellationToken: cancellationToken)))
            .ToList();

        return Result.Success(new SeriesDetailDto
        {
            PublicId = series.PublicId,
            Name = series.Name,
            Description = series.Description,
            CoverUrl = series.CoverUrl,
            Theme = series.Theme,
            Author = series.Author,
            CreatedAt = series.CreatedAt,
            UpdatedAt = series.UpdatedAt,
            Articles = articles,
        });
    }

    private sealed record SeriesRow
    {
        public long Id { get; init; }

        public Guid PublicId { get; init; }

        public string Name { get; init; } = string.Empty;

        public string Description { get; init; } = string.Empty;

        public string CoverUrl { get; init; } = string.Empty;

        public string Theme { get; init; } = string.Empty;

        public string Author { get; init; } = string.Empty;

        public DateTimeOffset CreatedAt { get; init; }

        public DateTimeOffset UpdatedAt { get; init; }
    }
}
