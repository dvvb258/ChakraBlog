using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Dapper;

namespace Chakra.Modules.Blog.Application.Categories;

/// <summary>
/// Public category DTO with active article count.
/// </summary>
public sealed record CategoryDto
{
    /// <summary>External UUIDv7 identifier.</summary>
    public Guid PublicId { get; init; }

    /// <summary>Category display name.</summary>
    public string Name { get; init; } = string.Empty;

    /// <summary>Ascending sort order.</summary>
    public int Sort { get; init; }

    /// <summary>Number of active articles in this category.</summary>
    public long ArticleCount { get; init; }
}

/// <summary>
/// Queries all active categories ordered by <c>sort</c>.
/// </summary>
public sealed record GetCategoriesQuery : IQuery<Result<IReadOnlyList<CategoryDto>>>;

/// <summary>
/// Handles <see cref="GetCategoriesQuery"/>.
/// </summary>
public sealed class GetCategoriesHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetCategoriesQuery, Result<IReadOnlyList<CategoryDto>>>
{
    /// <inheritdoc />
    public async Task<Result<IReadOnlyList<CategoryDto>>> Handle(
        GetCategoriesQuery request,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                c.public_id,
                c.name,
                c.sort,
                COUNT(a.id) AS article_count
            FROM blog.categories c
            LEFT JOIN blog.articles a
                ON a.category_id = c.id
               AND a.is_del = false
            WHERE c.is_del = false
            GROUP BY c.id, c.public_id, c.name, c.sort
            ORDER BY c.sort ASC, c.id ASC;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var items = (await connection.QueryAsync<CategoryDto>(
            new CommandDefinition(sql, cancellationToken: cancellationToken)))
            .ToList();

        return Result.Success<IReadOnlyList<CategoryDto>>(items);
    }
}
