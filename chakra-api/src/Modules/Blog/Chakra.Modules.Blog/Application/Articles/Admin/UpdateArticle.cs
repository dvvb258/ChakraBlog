using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Exceptions;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Domain.Entities;
using Chakra.Modules.Blog.Infrastructure.Ai;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Chakra.Modules.Blog.Application.Articles.Admin;

/// <summary>
/// Updates an existing blog article with optimistic concurrency checking.
/// Requires <see cref="UpdateArticleCommand.Summary"/> when LLM summarization is not configured.
/// </summary>
public sealed record UpdateArticleCommand(
    long Id,
    string Title,
    string Content,
    string? Summary,
    IReadOnlyList<string>? Tags,
    long CategoryId,
    long? SeriesId,
    string? Author,
    int ExpectedVersion) : ICommand<Result<AdminArticleDto>>;

/// <summary>
/// Validator for <see cref="UpdateArticleCommand"/>.
/// </summary>
public sealed class UpdateArticleCommandValidator : AbstractValidator<UpdateArticleCommand>
{
    /// <summary>Initializes a new instance of the <see cref="UpdateArticleCommandValidator"/> class.</summary>
    public UpdateArticleCommandValidator(IOptions<AISettings> aiOptions)
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.ExpectedVersion).GreaterThanOrEqualTo(1);
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Content).NotEmpty();
        RuleFor(x => x.Summary)
            .NotEmpty()
            .WithMessage("Summary is required when LLM summarization is not configured.")
            .When(_ => !aiOptions.Value.IsConfigured);
        RuleFor(x => x.Summary).MaximumLength(500);
        RuleFor(x => x.Author).MaximumLength(100);
        RuleFor(x => x.CategoryId).GreaterThan(0);
        RuleFor(x => x.SeriesId).GreaterThan(0).When(x => x.SeriesId.HasValue);
        RuleFor(x => x.Tags)
            .Must(tags => tags is null || tags.Count <= Article.MaxTags)
            .WithMessage($"At most {Article.MaxTags} tags are allowed.");
        RuleForEach(x => x.Tags)
            .Must(tag => !string.IsNullOrWhiteSpace(tag) && tag.Trim().Length <= Article.MaxTagLength)
            .WithMessage($"Each tag must be non-empty and at most {Article.MaxTagLength} characters.");
    }
}

/// <summary>
/// Handles <see cref="UpdateArticleCommand"/>.
/// </summary>
public sealed class UpdateArticleHandler(
    BlogDbContext dbContext,
    IOptions<AISettings> aiOptions,
    ILogger<UpdateArticleHandler> logger)
    : ICommandHandler<UpdateArticleCommand, Result<AdminArticleDto>>
{
    /// <inheritdoc />
    public async Task<Result<AdminArticleDto>> Handle(
        UpdateArticleCommand request,
        CancellationToken cancellationToken)
    {
        var entity = await dbContext.Articles
            .FirstOrDefaultAsync(a => a.Id == request.Id, cancellationToken);

        if (entity is null)
        {
            return Result<AdminArticleDto>.NotFound(BlogErrorCodes.ArticleNotFound, "Article not found.");
        }

        if (entity.Version != request.ExpectedVersion)
        {
            throw new ConcurrencyException($"Article '{entity.Id}' was modified by another request.");
        }

        var categoryName = await dbContext.Categories
            .AsNoTracking()
            .Where(c => c.Id == request.CategoryId)
            .Select(c => c.Name)
            .FirstOrDefaultAsync(cancellationToken);

        if (categoryName is null)
        {
            return Result<AdminArticleDto>.NotFound(BlogErrorCodes.CategoryNotFound, "Category not found.");
        }

        string? seriesName = null;
        if (request.SeriesId.HasValue)
        {
            seriesName = await dbContext.Series
                .AsNoTracking()
                .Where(s => s.Id == request.SeriesId.Value)
                .Select(s => s.Name)
                .FirstOrDefaultAsync(cancellationToken);

            if (seriesName is null)
            {
                return Result<AdminArticleDto>.NotFound(BlogErrorCodes.SeriesNotFound, "Series not found.");
            }
        }

        var resolvedSummary = await CreateArticleHandler.ResolveSummaryAsync(
            request.Summary,
            request.Title,
            request.Content,
            aiOptions.Value,
            logger,
            cancellationToken);

        if (resolvedSummary.IsFailure)
        {
            return Result<AdminArticleDto>.FromFailure(resolvedSummary);
        }

        dbContext.Entry(entity).Property(e => e.Version).OriginalValue = request.ExpectedVersion;
        entity.Update(
            title: request.Title,
            content: request.Content,
            summary: resolvedSummary.Value,
            tags: request.Tags,
            categoryId: request.CategoryId,
            seriesId: request.SeriesId,
            author: request.Author);

        await dbContext.SaveChangesAsync(cancellationToken);

        return Result.Success(CreateArticleHandler.ToDto(entity, categoryName, seriesName));
    }
}
