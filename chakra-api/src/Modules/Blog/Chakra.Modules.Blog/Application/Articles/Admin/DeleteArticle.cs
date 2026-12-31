using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.Blog.Application.Articles.Admin;

/// <summary>
/// Soft-deletes a blog article.
/// </summary>
public sealed record DeleteArticleCommand(long Id) : ICommand<Result>;

/// <summary>
/// Handles <see cref="DeleteArticleCommand"/>.
/// </summary>
public sealed class DeleteArticleHandler(BlogDbContext dbContext)
    : ICommandHandler<DeleteArticleCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(DeleteArticleCommand request, CancellationToken cancellationToken)
    {
        var entity = await dbContext.Articles
            .FirstOrDefaultAsync(a => a.Id == request.Id, cancellationToken);

        if (entity is null)
        {
            return Result.NotFound(BlogErrorCodes.ArticleNotFound, "Article not found.");
        }

        dbContext.Articles.Remove(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Result.Success();
    }
}
