using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Pagination;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Chakra.Modules.Blog.Domain.Enums;
using Dapper;
using FluentValidation;

namespace Chakra.Modules.Blog.Application.Articles;

/// <summary>
/// Queries paginated publicly visible articles from <c>blog.articles</c>.
/// </summary>
public sealed record GetPublishedArticlesQuery(
    string? Keyword = null,
    Guid? CategoryPublicId = null,
    string? Tag = null,
    string? SortBy = null,
    int PageIndex = 1,
    int PageSize = 10) : IQuery<Result<PagedResult<ArticleListItemDto>>>;

/// <summary>
/// Validator for <see cref="GetPublishedArticlesQuery"/>.
/// </summary>
public sealed class GetPublishedArticlesQueryValidator : AbstractValidator<GetPublishedArticlesQuery>
{
    /// <summary>Initializes a new instance of the <see cref="GetPublishedArticlesQueryValidator"/> class.</summary>
    public GetPublishedArticlesQueryValidator()
    {
        RuleFor(x => x.PageIndex).InclusiveBetween(1, 10000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

/// <summary>
/// Handles <see cref="GetPublishedArticlesQuery"/> using parameterized Dapper SQL.
/// </summary>
public sealed class GetPublishedArticlesHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetPublishedArticlesQuery, Result<PagedResult<ArticleListItemDto>>>
{
    /// <inheritdoc />
    public async Task<Result<PagedResult<ArticleListItemDto>>> Handle(
        GetPublishedArticlesQuery request,
        CancellationToken cancellationToken)
    {
        var offset = (long)(request.PageIndex - 1) * request.PageSize;
        var parameters = new DynamicParameters();
        parameters.Add("publishedStatus", (int)ArticleStatus.Published);

        var conditions = new List<string>
        {
            "a.is_del = false",
            "a.status = @publishedStatus",
        };

        if (!string.IsNullOrWhiteSpace(request.Keyword))
        {
            conditions.Add("(a.title ILIKE @keyword ESCAPE '\\' OR a.summary ILIKE @keyword ESCAPE '\\' OR EXISTS (SELECT 1 FROM unnest(a.tags) t WHERE t ILIKE @keyword ESCAPE '\\'))");
            parameters.Add("keyword", SqlLikeHelper.WrapContainsPattern(request.Keyword));
        }

        if (request.CategoryPublicId.HasValue)
        {
            conditions.Add("c.public_id = @categoryPublicId");
            parameters.Add("categoryPublicId", request.CategoryPublicId.Value);
        }

        if (!string.IsNullOrWhiteSpace(request.Tag))
        {
            conditions.Add("@tag = ANY(a.tags)");
            parameters.Add("tag", request.Tag.Trim());
        }

        var orderBy = request.SortBy?.Trim().ToLowerInvariant() switch
        {
            "views" => "a.views DESC, a.created_at DESC, a.id DESC",
            _ => "a.created_at DESC, a.id DESC",
        };

        parameters.Add("limit", request.PageSize);
        parameters.Add("offset", offset);

        var whereClause = $"WHERE {string.Join(" AND ", conditions)}";
        var sql = $"""
            SELECT COUNT(1)
            FROM blog.articles a
            INNER JOIN blog.categories c ON c.id = a.category_id AND c.is_del = false
            {whereClause};

            SELECT
                a.public_id,
                a.title,
                a.summary,
                a.reading_time,
                a.tags,
                c.public_id AS category_public_id,
                c.name AS category_name,
                s.public_id AS series_public_id,
                a.author,
                a.cover_color,
                a.cover_url,
                a.views,
                a.created_at,
                a.updated_at
            FROM blog.articles a
            INNER JOIN blog.categories c ON c.id = a.category_id AND c.is_del = false
            LEFT JOIN blog.series s ON s.id = a.series_id AND s.is_del = false
            {whereClause}
            ORDER BY {orderBy}
            LIMIT @limit OFFSET @offset;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        await using var multi = await connection.QueryMultipleAsync(
            new CommandDefinition(sql, parameters, cancellationToken: cancellationToken));

        var total = await multi.ReadSingleAsync<long>();
        var items = (await multi.ReadAsync<ArticleListItemDto>()).ToList();

        return Result.Success(new PagedResult<ArticleListItemDto>
        {
            Items = items,
            Total = total,
            PageIndex = request.PageIndex,
            PageSize = request.PageSize,
        });
    }
}
