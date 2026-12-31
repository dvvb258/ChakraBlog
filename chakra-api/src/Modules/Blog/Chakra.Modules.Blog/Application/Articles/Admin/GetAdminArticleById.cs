using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Dapper;

namespace Chakra.Modules.Blog.Application.Articles.Admin;

/// <summary>
/// Queries full article details by internal ID for the admin editor.
/// </summary>
public sealed record GetAdminArticleByIdQuery(long Id) : IQuery<Result<AdminArticleDto>>;

/// <summary>
/// Handles <see cref="GetAdminArticleByIdQuery"/>.
/// </summary>
public sealed class GetAdminArticleByIdHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetAdminArticleByIdQuery, Result<AdminArticleDto>>
{
    /// <inheritdoc />
    public async Task<Result<AdminArticleDto>> Handle(
        GetAdminArticleByIdQuery request,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT
                a.id,
                a.public_id,
                a.title,
                a.content,
                a.summary,
                a.reading_time,
                a.tags,
                a.category_id,
                COALESCE(c.name, '') AS category_name,
                a.series_id,
                s.name AS series_name,
                a.author,
                a.views,
                a.source_link,
                a.version,
                a.created_at,
                a.updated_at
            FROM blog.articles a
            LEFT JOIN blog.categories c ON c.id = a.category_id AND c.is_del = false
            LEFT JOIN blog.series s ON s.id = a.series_id AND s.is_del = false
            WHERE a.id = @id
              AND a.is_del = false
            LIMIT 1;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var article = await connection.QuerySingleOrDefaultAsync<AdminArticleDto>(
            new CommandDefinition(sql, new { id = request.Id }, cancellationToken: cancellationToken));

        return article is null
            ? Result<AdminArticleDto>.NotFound(BlogErrorCodes.ArticleNotFound, "Article not found.")
            : Result.Success(article);
    }
}
