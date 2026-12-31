using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Pagination;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Dapper;
using FluentValidation;

namespace Chakra.Modules.Blog.Application.Articles.Admin;

/// <summary>
/// Queries paginated articles for the admin console without loading full Markdown content.
/// </summary>
public sealed record GetAdminArticlesQuery(
    string? Keyword = null,
    long? CategoryId = null,
    long? SeriesId = null,
    int PageIndex = 1,
    int PageSize = 20) : IQuery<Result<PagedResult<AdminArticleListItemDto>>>;

/// <summary>
/// Validator for <see cref="GetAdminArticlesQuery"/>.
/// </summary>
public sealed class GetAdminArticlesQueryValidator : AbstractValidator<GetAdminArticlesQuery>
{
    /// <summary>Initializes a new instance of the <see cref="GetAdminArticlesQueryValidator"/> class.</summary>
    public GetAdminArticlesQueryValidator()
    {
        RuleFor(x => x.PageIndex).InclusiveBetween(1, 10000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}

/// <summary>
/// Handles <see cref="GetAdminArticlesQuery"/>.
/// </summary>
public sealed class GetAdminArticlesHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetAdminArticlesQuery, Result<PagedResult<AdminArticleListItemDto>>>
{
    /// <inheritdoc />
    public async Task<Result<PagedResult<AdminArticleListItemDto>>> Handle(
        GetAdminArticlesQuery request,
        CancellationToken cancellationToken)
    {
        var offset = (long)(request.PageIndex - 1) * request.PageSize;
        var parameters = new DynamicParameters();
        var conditions = new List<string> { "a.is_del = false" };

        if (!string.IsNullOrWhiteSpace(request.Keyword))
        {
            conditions.Add("(a.title ILIKE @keyword ESCAPE '\\' OR a.summary ILIKE @keyword ESCAPE '\\' OR a.author ILIKE @keyword ESCAPE '\\' OR EXISTS (SELECT 1 FROM unnest(a.tags) t WHERE t ILIKE @keyword ESCAPE '\\'))");
            parameters.Add("keyword", SqlLikeHelper.WrapContainsPattern(request.Keyword));
        }

        if (request.CategoryId.HasValue)
        {
            conditions.Add("a.category_id = @categoryId");
            parameters.Add("categoryId", request.CategoryId.Value);
        }

        if (request.SeriesId.HasValue)
        {
            conditions.Add("a.series_id = @seriesId");
            parameters.Add("seriesId", request.SeriesId.Value);
        }

        parameters.Add("limit", request.PageSize);
        parameters.Add("offset", offset);

        var whereClause = $"WHERE {string.Join(" AND ", conditions)}";
        var sql = $"""
            SELECT COUNT(1)
            FROM blog.articles a
            {whereClause};

            SELECT
                a.id,
                a.public_id,
                a.title,
                a.reading_time,
                a.tags,
                a.category_id,
                COALESCE(c.name, '') AS category_name,
                a.series_id,
                s.name AS series_name,
                a.author,
                a.views,
                a.version,
                a.created_at,
                a.updated_at
            FROM blog.articles a
            LEFT JOIN blog.categories c ON c.id = a.category_id AND c.is_del = false
            LEFT JOIN blog.series s ON s.id = a.series_id AND s.is_del = false
            {whereClause}
            ORDER BY a.created_at DESC, a.id DESC
            LIMIT @limit OFFSET @offset;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        await using var multi = await connection.QueryMultipleAsync(
            new CommandDefinition(sql, parameters, cancellationToken: cancellationToken));

        var total = await multi.ReadSingleAsync<long>();
        var items = (await multi.ReadAsync<AdminArticleListItemDto>()).ToList();

        return Result.Success(new PagedResult<AdminArticleListItemDto>
        {
            Items = items,
            Total = total,
            PageIndex = request.PageIndex,
            PageSize = request.PageSize,
        });
    }
}
