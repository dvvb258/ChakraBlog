using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Domain.Entities;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.Blog.Application.Categories;

/// <summary>
/// Creates a new blog category.
/// </summary>
public sealed record CreateCategoryCommand(string Name, int Sort = 0) : ICommand<Result<AdminCategoryDto>>;

/// <summary>
/// Validator for <see cref="CreateCategoryCommand"/>.
/// </summary>
public sealed class CreateCategoryCommandValidator : AbstractValidator<CreateCategoryCommand>
{
    /// <summary>Initializes a new instance of the <see cref="CreateCategoryCommandValidator"/> class.</summary>
    public CreateCategoryCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(50);
    }
}

/// <summary>
/// Handles <see cref="CreateCategoryCommand"/>.
/// </summary>
public sealed class CreateCategoryHandler(
    BlogDbContext dbContext,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
    : ICommandHandler<CreateCategoryCommand, Result<AdminCategoryDto>>
{
    /// <inheritdoc />
    public async Task<Result<AdminCategoryDto>> Handle(
        CreateCategoryCommand request,
        CancellationToken cancellationToken)
    {
        var normalizedName = request.Name.Trim();
        var lowerName = normalizedName.ToLowerInvariant();
        var exists = await dbContext.Categories
            .AsNoTracking()
            .AnyAsync(c => c.Name.ToLower() == lowerName, cancellationToken);

        if (exists)
        {
            return Result<AdminCategoryDto>.Conflict(
                BlogErrorCodes.CategoryNameExists,
                $"Category '{normalizedName}' already exists.");
        }

        long? actorId = currentUser is { IsAuthenticated: true, UserId: > 0 } ? currentUser.UserId : null;
        var entity = Category.Create(normalizedName, request.Sort, timeProvider.GetUtcNow(), actorId);
        dbContext.Categories.Add(entity);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (IsDuplicateCategoryName(ex))
        {
            return Result<AdminCategoryDto>.Conflict(
                BlogErrorCodes.CategoryNameExists,
                $"Category '{normalizedName}' already exists.");
        }

        return Result.Success(new AdminCategoryDto
        {
            Id = entity.Id,
            PublicId = entity.PublicId,
            Name = entity.Name,
            Sort = entity.Sort,
            ArticleCount = 0,
            Version = entity.Version,
            UpdatedAt = entity.UpdatedAt,
        });
    }

    internal static bool IsDuplicateCategoryName(DbUpdateException ex)
    {
        var message = (ex.InnerException?.Message ?? ex.Message).ToLowerInvariant();
        return message.Contains("ix_blog_categories_name", StringComparison.Ordinal)
            || message.Contains("23505", StringComparison.Ordinal);
    }
}
