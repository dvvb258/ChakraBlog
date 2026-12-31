using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Pagination;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Dapper;
using FluentValidation;

namespace Chakra.Modules.Blog.Application.Series;

/// <summary>
/// Admin series DTO including internal ID, article count, and concurrency version.
/// </summary>
public sealed record AdminSeriesDto
{
    /// <summary>Internal identity ID.</summary>
    public long Id { get; init; }

    /// <summary>External UUIDv7 identifier.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Series name.</summary>
    public string Name { get; init; } = string.Empty;

    /// <summary>Series description.</summary>
    public string Description { get; init; } = string.Empty;

    /// <summary>Cover image URL.</summary>
    public string CoverUrl { get; init; } = string.Empty;

    /// <summary>Optional hex theme color.</summary>
    public string Theme { get; init; } = string.Empty;

    /// <summary>Author display name.</summary>
    public string Author { get; init; } = string.Empty;

    /// <summary>Active article count.</summary>
    public long ArticleCount { get; init; }

    /// <summary>Optimistic concurrency version.</summary>
    public int Version { get; init; }

    /// <summary>Last update timestamp in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>
/// Queries paginated blog series for the admin console.
/// </summary>
public sealed record GetAdminSeriesListQuery(
    string? Keyword = null,
    int PageIndex = 1,
    int PageSize = 20) : IQuery<Result<PagedResult<AdminSeriesDto>>>;

/// <summary>
/// Validator for <see cref="GetAdminSeriesListQuery"/>.
/// </summary>
public sealed class GetAdminSeriesListQueryValidator : AbstractValidator<GetAdminSeriesListQuery>
{
    /// <summary>Initializes a new instance of the <see cref="GetAdminSeriesListQueryValidator"/> class.</summary>
    public GetAdminSeriesListQueryValidator()
    {
        RuleFor(x => x.PageIndex).InclusiveBetween(1, 10000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

/// <summary>
/// Handles <see cref="GetAdminSeriesListQuery"/>.
/// </summary>
public sealed class GetAdminSeriesListHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetAdminSeriesListQuery, Result<PagedResult<AdminSeriesDto>>>
{
    /// <inheritdoc />
    public async Task<Result<PagedResult<AdminSeriesDto>>> Handle(
        GetAdminSeriesListQuery request,
        CancellationToken cancellationToken)
    {
        var offset = (long)(request.PageIndex - 1) * request.PageSize;
        var parameters = new DynamicParameters();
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
                s.id,
                s.public_id,
                s.name,
                s.description,
                s.cover_url,
                s.theme,
                s.author,
                COUNT(a.id) AS article_count,
                s.version,
                s.updated_at
            FROM blog.series s
            LEFT JOIN blog.articles a
                ON a.series_id = s.id
               AND a.is_del = false
            {whereClause}
            GROUP BY s.id, s.public_id, s.name, s.description, s.cover_url, s.theme, s.author, s.version, s.updated_at
            ORDER BY s.updated_at DESC, s.id DESC
            LIMIT @limit OFFSET @offset;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        await using var multi = await connection.QueryMultipleAsync(
            new CommandDefinition(sql, parameters, cancellationToken: cancellationToken));

        var total = await multi.ReadSingleAsync<long>();
        var items = (await multi.ReadAsync<AdminSeriesDto>()).ToList();

        return Result.Success(new PagedResult<AdminSeriesDto>
        {
            Items = items,
            Total = total,
            PageIndex = request.PageIndex,
            PageSize = request.PageSize,
        });
    }
}
