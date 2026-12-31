using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Infrastructure.Data;
using Dapper;

namespace Chakra.Modules.Blog.Application.Categories;

/// <summary>
/// Admin category DTO including internal ID, article count, and concurrency version.
/// </summary>
public sealed record AdminCategoryDto
{
    /// <summary>Internal identity ID.</summary>
    public long Id { get; init; }

    /// <summary>External UUIDv7 identifier.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Category display name.</summary>
    public string Name { get; init; } = string.Empty;

    /// <summary>Ascending sort order.</summary>
    public int Sort { get; init; }

    /// <summary>Active article count.</summary>
    public long ArticleCount { get; init; }

    /// <summary>Optimistic concurrency version.</summary>
    public int Version { get; init; }

    /// <summary>Last update timestamp in UTC.</summary>
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>
/// Queries categories for the admin console.
/// </summary>
public sealed record GetAdminCategoriesQuery(string? Keyword = null) : IQuery<Result<IReadOnlyList<AdminCategoryDto>>>;

/// <summary>
/// Handles <see cref="GetAdminCategoriesQuery"/>.
/// </summary>
public sealed class GetAdminCategoriesHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetAdminCategoriesQuery, Result<IReadOnlyList<AdminCategoryDto>>>
{
    /// <inheritdoc />
    public async Task<Result<IReadOnlyList<AdminCategoryDto>>> Handle(
        GetAdminCategoriesQuery request,
        CancellationToken cancellationToken)
    {
        var parameters = new DynamicParameters();
        var conditions = new List<string> { "c.is_del = false" };
        if (!string.IsNullOrWhiteSpace(request.Keyword))
        {
            conditions.Add("c.name ILIKE @keyword ESCAPE '\\'");
            parameters.Add("keyword", SqlLikeHelper.WrapContainsPattern(request.Keyword));
        }

        var sql = $"""
            SELECT
                c.id,
                c.public_id,
                c.name,
                c.sort,
                COUNT(a.id) AS article_count,
                c.version,
                c.updated_at
            FROM blog.categories c
            LEFT JOIN blog.articles a
                ON a.category_id = c.id
               AND a.is_del = false
            WHERE {string.Join(" AND ", conditions)}
            GROUP BY c.id, c.public_id, c.name, c.sort, c.version, c.updated_at
            ORDER BY c.sort ASC, c.id ASC;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var items = (await connection.QueryAsync<AdminCategoryDto>(
            new CommandDefinition(sql, parameters, cancellationToken: cancellationToken)))
            .ToList();

        return Result.Success<IReadOnlyList<AdminCategoryDto>>(items);
    }
}
