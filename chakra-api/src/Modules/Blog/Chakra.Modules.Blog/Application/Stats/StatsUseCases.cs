using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.Attributes;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Domain.Entities;
using Chakra.Modules.Blog.Domain.Enums;
using Dapper;

namespace Chakra.Modules.Blog.Application.Stats;

/// <summary>Total site visit counter payload.</summary>
public sealed record SystemVisitsDto(long Visits);

/// <summary>Article view counter payload.</summary>
public sealed record ArticleViewsDto(long Views);

/// <summary>Reads the total site visit count.</summary>
public sealed record GetSystemVisitsQuery : IQuery<Result<SystemVisitsDto>>;

/// <summary>Handles <see cref="GetSystemVisitsQuery"/>.</summary>
public sealed class GetSystemVisitsHandler(IDbConnectionFactory connectionFactory)
    : IQueryHandler<GetSystemVisitsQuery, Result<SystemVisitsDto>>
{
    /// <inheritdoc />
    public async Task<Result<SystemVisitsDto>> Handle(
        GetSystemVisitsQuery request,
        CancellationToken cancellationToken)
    {
        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var visits = await connection.ExecuteScalarAsync<long?>(
            new CommandDefinition(
                "SELECT value FROM blog.system_stats WHERE key = @key;",
                new { key = SystemStat.SystemVisitsKey },
                cancellationToken: cancellationToken));

        return Result.Success(new SystemVisitsDto(visits ?? 0));
    }
}

/// <summary>Atomically increments total site visits.</summary>
[SkipAuditLog]
public sealed record IncrementSystemVisitCommand : ICommand<Result<SystemVisitsDto>>;

/// <summary>Handles <see cref="IncrementSystemVisitCommand"/>.</summary>
public sealed class IncrementSystemVisitHandler(IDbConnectionFactory connectionFactory)
    : ICommandHandler<IncrementSystemVisitCommand, Result<SystemVisitsDto>>
{
    /// <inheritdoc />
    public async Task<Result<SystemVisitsDto>> Handle(
        IncrementSystemVisitCommand request,
        CancellationToken cancellationToken)
    {
        const string sql = """
            INSERT INTO blog.system_stats (key, value)
            VALUES (@key, 1)
            ON CONFLICT (key) DO UPDATE
            SET value = blog.system_stats.value + 1
            RETURNING value;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var visits = await connection.ExecuteScalarAsync<long>(
            new CommandDefinition(sql, new { key = SystemStat.SystemVisitsKey }, cancellationToken: cancellationToken));

        return Result.Success(new SystemVisitsDto(visits));
    }
}

/// <summary>Atomically increments view count for a published article.</summary>
[SkipAuditLog]
public sealed record IncrementArticleViewCommand(Guid PublicId) : ICommand<Result<ArticleViewsDto>>;

/// <summary>Handles <see cref="IncrementArticleViewCommand"/>.</summary>
public sealed class IncrementArticleViewHandler(IDbConnectionFactory connectionFactory)
    : ICommandHandler<IncrementArticleViewCommand, Result<ArticleViewsDto>>
{
    /// <inheritdoc />
    public async Task<Result<ArticleViewsDto>> Handle(
        IncrementArticleViewCommand request,
        CancellationToken cancellationToken)
    {
        const string sql = """
            UPDATE blog.articles
            SET views = views + 1
            WHERE public_id = @publicId
              AND is_del = false
              AND status = @publishedStatus
            RETURNING views;
            """;

        await using var connection = connectionFactory.CreateConnection();
        await connection.OpenAsync(cancellationToken);

        var views = await connection.ExecuteScalarAsync<long?>(
            new CommandDefinition(
                sql,
                new { publicId = request.PublicId, publishedStatus = (int)ArticleStatus.Published },
                cancellationToken: cancellationToken));

        return views is null
            ? Result<ArticleViewsDto>.NotFound(BlogErrorCodes.ArticleNotFound, "Article not found.")
            : Result.Success(new ArticleViewsDto(views.Value));
    }
}
