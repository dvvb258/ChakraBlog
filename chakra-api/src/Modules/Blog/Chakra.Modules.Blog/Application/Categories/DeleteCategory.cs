using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.Blog.Application.Categories;

/// <summary>
/// Soft-deletes a blog category if no active articles reference it.
/// </summary>
public sealed record DeleteCategoryCommand(long Id) : ICommand<Result>;

/// <summary>
/// Handles <see cref="DeleteCategoryCommand"/>.
/// </summary>
public sealed class DeleteCategoryHandler(BlogDbContext dbContext)
    : ICommandHandler<DeleteCategoryCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(DeleteCategoryCommand request, CancellationToken cancellationToken)
    {
        var entity = await dbContext.Categories
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken);

        if (entity is null)
        {
            return Result.NotFound(BlogErrorCodes.CategoryNotFound, "Category not found.");
        }

        var hasActiveArticles = await dbContext.Articles
            .AsNoTracking()
            .AnyAsync(a => a.CategoryId == entity.Id, cancellationToken);

        if (hasActiveArticles)
        {
            return Result.Conflict(
                BlogErrorCodes.CategoryInUse,
                "Cannot delete this category because active articles still reference it.");
        }

        dbContext.Categories.Remove(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Result.Success();
    }
}
