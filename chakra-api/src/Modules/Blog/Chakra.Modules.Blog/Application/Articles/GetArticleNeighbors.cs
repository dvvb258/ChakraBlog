using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Domain.Enums;
using Dapper;

namespace Chakra.Modules.Blog.Application.Articles;

/// <summary>
/// Queries the previous and next published articles relative to <paramref name="PublicId"/>.
/// </summary>
public sealed record GetArticleNeighborsQuery(Guid PublicId) : IQuery<Result<ArticleNeighborsDto>>;

/// <summary>
/// Handles <see cref="GetArticleNeighborsQuery"/>.
/// </summary>
public sealed class GetArticleNeighborsHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetArticleNeighborsQuery, Result<ArticleNeighborsDto>>
{
    /// <inheritdoc />
    public async Task<Result<ArticleNeighborsDto>> Handle(
        GetArticleNeighborsQuery request,
        CancellationToken cancellationToken)
    {
        const string currentSql = """
            SELECT id, created_at
            FROM blog.articles
            WHERE public_id = @publicId
              AND is_del = false
              AND status = @publishedStatus
            LIMIT 1;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var current = await connection.QuerySingleOrDefaultAsync<CurrentArticleRow>(
            new CommandDefinition(
                currentSql,
                new { publicId = request.PublicId, publishedStatus = (int)ArticleStatus.Published },
                cancellationToken: cancellationToken));

        if (current is null)
        {
            return Result<ArticleNeighborsDto>.NotFound(BlogErrorCodes.ArticleNotFound, "Article not found.");
        }

        const string neighborsSql = """
            SELECT public_id, title
            FROM blog.articles
            WHERE is_del = false
              AND status = @publishedStatus
              AND (created_at > @createdAt OR (created_at = @createdAt AND id > @id))
            ORDER BY created_at ASC, id ASC
            LIMIT 1;

            SELECT public_id, title
            FROM blog.articles
            WHERE is_del = false
              AND status = @publishedStatus
              AND (created_at < @createdAt OR (created_at = @createdAt AND id < @id))
            ORDER BY created_at DESC, id DESC
            LIMIT 1;
            """;

        await using var multi = await connection.QueryMultipleAsync(
            new CommandDefinition(
                neighborsSql,
                new
                {
                    id = current.Id,
                    createdAt = current.CreatedAt,
                    publishedStatus = (int)ArticleStatus.Published,
                },
                cancellationToken: cancellationToken));

        var prev = await multi.ReadSingleOrDefaultAsync<ArticleNeighborItemDto>();
        var next = await multi.ReadSingleOrDefaultAsync<ArticleNeighborItemDto>();

        return Result.Success(new ArticleNeighborsDto(prev, next));
    }

    private sealed record CurrentArticleRow
    {
        public long Id { get; init; }

        public DateTimeOffset CreatedAt { get; init; }
    }
}
