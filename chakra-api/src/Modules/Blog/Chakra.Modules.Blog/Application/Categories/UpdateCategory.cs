using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Exceptions;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.Blog.Application.Categories;

/// <summary>
/// Updates an existing blog category with optimistic concurrency checking.
/// </summary>
public sealed record UpdateCategoryCommand(long Id, string Name, int Sort, int ExpectedVersion)
    : ICommand<Result<AdminCategoryDto>>;

/// <summary>
/// Validator for <see cref="UpdateCategoryCommand"/>.
/// </summary>
public sealed class UpdateCategoryCommandValidator : AbstractValidator<UpdateCategoryCommand>
{
    /// <summary>Initializes a new instance of the <see cref="UpdateCategoryCommandValidator"/> class.</summary>
    public UpdateCategoryCommandValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(50);
        RuleFor(x => x.ExpectedVersion).GreaterThanOrEqualTo(1);
    }
}

/// <summary>
/// Handles <see cref="UpdateCategoryCommand"/>.
/// </summary>
public sealed class UpdateCategoryHandler(BlogDbContext dbContext)
    : ICommandHandler<UpdateCategoryCommand, Result<AdminCategoryDto>>
{
    /// <inheritdoc />
    public async Task<Result<AdminCategoryDto>> Handle(
        UpdateCategoryCommand request,
        CancellationToken cancellationToken)
    {
        var entity = await dbContext.Categories
            .FirstOrDefaultAsync(c => c.Id == request.Id, cancellationToken);

        if (entity is null)
        {
            return Result<AdminCategoryDto>.NotFound(BlogErrorCodes.CategoryNotFound, "Category not found.");
        }

        if (entity.Version != request.ExpectedVersion)
        {
            throw new ConcurrencyException($"Category '{entity.Id}' was modified by another request.");
        }

        var normalizedName = request.Name.Trim();
        var lowerName = normalizedName.ToLowerInvariant();
        var duplicate = await dbContext.Categories
            .AsNoTracking()
            .AnyAsync(c => c.Id != entity.Id && c.Name.ToLower() == lowerName, cancellationToken);

        if (duplicate)
        {
            return Result<AdminCategoryDto>.Conflict(
                BlogErrorCodes.CategoryNameExists,
                $"Category '{normalizedName}' already exists.");
        }

        dbContext.Entry(entity).Property(e => e.Version).OriginalValue = request.ExpectedVersion;
        entity.Update(normalizedName, request.Sort);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (CreateCategoryHandler.IsDuplicateCategoryName(ex))
        {
            return Result<AdminCategoryDto>.Conflict(
                BlogErrorCodes.CategoryNameExists,
                $"Category '{normalizedName}' already exists.");
        }

        var articleCount = await dbContext.Articles
            .AsNoTracking()
            .LongCountAsync(a => a.CategoryId == entity.Id, cancellationToken);

        return Result.Success(new AdminCategoryDto
        {
            Id = entity.Id,
            PublicId = entity.PublicId,
            Name = entity.Name,
            Sort = entity.Sort,
            ArticleCount = articleCount,
            Version = entity.Version,
            UpdatedAt = entity.UpdatedAt,
        });
    }
}
