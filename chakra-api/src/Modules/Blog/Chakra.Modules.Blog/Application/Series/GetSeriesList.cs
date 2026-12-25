using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Pagination;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Chakra.Modules.Blog.Domain.Enums;
using Dapper;
using FluentValidation;

namespace Chakra.Modules.Blog.Application.Series;

/// <summary>
/// Public series list item DTO.
/// </summary>
public sealed record SeriesListItemDto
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

    /// <summary>Published article count.</summary>
    public long ArticleCount { get; init; }

    /// <summary>Creation timestamp in UTC.</summary>
    public DateTimeOffset CreatedAt { get; init; }

    /// <summary>Last update timestamp in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>
/// Queries paginated blog series.
/// </summary>
public sealed record GetSeriesListQuery(
    string? Keyword = null,
    int PageIndex = 1,
    int PageSize = 10) : IQuery<Result<PagedResult<SeriesListItemDto>>>;

/// <summary>
/// Validator for <see cref="GetSeriesListQuery"/>.
/// </summary>
public sealed class GetSeriesListQueryValidator : AbstractValidator<GetSeriesListQuery>
{
    /// <summary>Initializes a new instance of the <see cref="GetSeriesListQueryValidator"/> class.</summary>
    public GetSeriesListQueryValidator()
    {
        RuleFor(x => x.PageIndex).InclusiveBetween(1, 10000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

/// <summary>
/// Handles <see cref="GetSeriesListQuery"/>.
/// </summary>
public sealed class GetSeriesListHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetSeriesListQuery, Result<PagedResult<SeriesListItemDto>>>
{
    /// <inheritdoc />
    public async Task<Result<PagedResult<SeriesListItemDto>>> Handle(
        GetSeriesListQuery request,
        CancellationToken cancellationToken)
    {
        var offset = (long)(request.PageIndex - 1) * request.PageSize;
        var parameters = new DynamicParameters();
        parameters.Add("publishedStatus", (int)ArticleStatus.Published);

        var conditions = new List<string> { "s.is_del = false" };
        if (!string.IsNullOrWhiteSpace(request.Keyword))
        {
            conditions.Add("(s.name ILIKE @keyword ESCAPE '\\' OR s.description ILIKE @keyword ESCAPE '\\')");
            parameters.Add("keyword", SqlLikeHelper.WrapContainsPattern(request.Keyword));
        }

        parameters.Add("limit", request.PageSize);
        parameters.Add("offset", offset);

        var whereClause = $"WHERE {string.Join(" AND ", conditions)}";
        var sql = $"""
            SELECT COUNT(1)
            FROM blog.series s
            {whereClause};

            SELECT
                s.public_id,
                s.name,
                s.description,
                s.cover_url,
                s.theme,
                s.author,
                COUNT(a.id) AS article_count,
                s.created_at,
                s.updated_at
            FROM blog.series s
            LEFT JOIN blog.articles a
                ON a.series_id = s.id
               AND a.is_del = false
               AND a.status = @publishedStatus
            {whereClause}
            GROUP BY s.id, s.public_id, s.name, s.description, s.cover_url, s.theme, s.author, s.created_at, s.updated_at
            ORDER BY s.updated_at DESC, s.id DESC
            LIMIT @limit OFFSET @offset;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        await using var multi = await connection.QueryMultipleAsync(
            new CommandDefinition(sql, parameters, cancellationToken: cancellationToken));

        var total = await multi.ReadSingleAsync<long>();
        var items = (await multi.ReadAsync<SeriesListItemDto>()).ToList();

        return Result.Success(new PagedResult<SeriesListItemDto>
        {
            Items = items,
            Total = total,
            PageIndex = request.PageIndex,
            PageSize = request.PageSize,
        });
    }
}
