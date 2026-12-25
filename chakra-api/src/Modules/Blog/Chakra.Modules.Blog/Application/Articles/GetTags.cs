using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Enums;
using Dapper;

namespace Chakra.Modules.Blog.Application.Articles;

/// <summary>
/// Queries distinct tags and their published article counts.
/// </summary>
public sealed record GetTagsQuery : IQuery<Result<IReadOnlyList<TagItemDto>>>;

/// <summary>
/// Handles <see cref="GetTagsQuery"/>.
/// </summary>
public sealed class GetTagsHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetTagsQuery, Result<IReadOnlyList<TagItemDto>>>
{
    /// <inheritdoc />
    public async Task<Result<IReadOnlyList<TagItemDto>>> Handle(
        GetTagsQuery request,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT tag AS name, COUNT(1) AS count
            FROM blog.articles a
            CROSS JOIN LATERAL unnest(a.tags) AS tag
            WHERE a.is_del = false
              AND a.status = @publishedStatus
              AND tag <> ''
            GROUP BY tag
            ORDER BY count DESC, tag ASC;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var items = (await connection.QueryAsync<TagItemDto>(
            new CommandDefinition(
                sql,
                new { publishedStatus = (int)ArticleStatus.Published },
                cancellationToken: cancellationToken)))
            .ToList();

        return Result.Success<IReadOnlyList<TagItemDto>>(items);
    }
}
