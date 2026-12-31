using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.Blog.Application.Series;

/// <summary>
/// Soft-deletes a blog series and detaches all active articles referencing it in the same transaction.
/// </summary>
public sealed record DeleteSeriesCommand(long Id) : ICommand<Result>;

/// <summary>
/// Handles <see cref="DeleteSeriesCommand"/>.
/// </summary>
public sealed class DeleteSeriesHandler(BlogDbContext dbContext)
    : ICommandHandler<DeleteSeriesCommand, Result>
{
    /// <inheritdoc />
    public async Task<Result> Handle(DeleteSeriesCommand request, CancellationToken cancellationToken)
    {
        var entity = await dbContext.Series
            .FirstOrDefaultAsync(s => s.Id == request.Id, cancellationToken);

        if (entity is null)
        {
            return Result.NotFound(BlogErrorCodes.SeriesNotFound, "Series not found.");
        }

        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        // Use ExecuteUpdateAsync so SQL ON DELETE SET NULL semantics apply to soft delete
        // without bumping article versions or updated_at timestamps.
        await dbContext.Articles
            .Where(a => a.SeriesId == entity.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.SeriesId, (long?)null), cancellationToken);

        dbContext.Series.Remove(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        return Result.Success();
    }
}
