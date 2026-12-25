using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Domain.Enums;
using Dapper;

namespace Chakra.Modules.Blog.Application.Articles;

/// <summary>
/// Queries a single published article by its external UUIDv7 <paramref name="PublicId"/>.
/// </summary>
public sealed record GetPublishedArticleByPublicIdQuery(Guid PublicId) : IQuery<Result<ArticleDto>>;

/// <summary>
/// Handles <see cref="GetPublishedArticleByPublicIdQuery"/>.
/// </summary>
public sealed class GetPublishedArticleByPublicIdHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetPublishedArticleByPublicIdQuery, Result<ArticleDto>>
{
    /// <inheritdoc />
    public async Task<Result<ArticleDto>> Handle(
        GetPublishedArticleByPublicIdQuery request,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                a.public_id,
                a.title,
                a.content,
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
            WHERE a.public_id = @publicId
              AND a.is_del = false
              AND a.status = @publishedStatus
            LIMIT 1;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var article = await connection.QuerySingleOrDefaultAsync<ArticleDto>(
            new CommandDefinition(
                sql,
                new { publicId = request.PublicId, publishedStatus = (int)ArticleStatus.Published },
                cancellationToken: cancellationToken));

        return article is null
            ? Result<ArticleDto>.NotFound(BlogErrorCodes.ArticleNotFound, "Article not found.")
            : Result.Success(article);
    }
}
