using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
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
/// Creates a new blog article from the admin console.
/// </summary>
public sealed record CreateArticleCommand(
    string Title,
    string Content,
    string? Summary,
    IReadOnlyList<string>? Tags,
    long CategoryId,
    long? SeriesId,
    string? Author) : ICommand<Result<AdminArticleDto>>;

/// <summary>
/// Validator for <see cref="CreateArticleCommand"/>.
/// Requires <see cref="CreateArticleCommand.Summary"/> when LLM summarization is not configured.
/// </summary>
public sealed class CreateArticleCommandValidator : AbstractValidator<CreateArticleCommand>
{
    /// <summary>Initializes a new instance of the <see cref="CreateArticleCommandValidator"/> class.</summary>
    public CreateArticleCommandValidator(IOptions<AISettings> aiOptions)
    {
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
/// Handles <see cref="CreateArticleCommand"/>.
/// </summary>
public sealed class CreateArticleHandler(
    BlogDbContext dbContext,
    ICurrentUser currentUser,
    IOptions<AISettings> aiOptions,
    TimeProvider timeProvider,
    ILogger<CreateArticleHandler> logger)
    : ICommandHandler<CreateArticleCommand, Result<AdminArticleDto>>
{
    /// <inheritdoc />
    public async Task<Result<AdminArticleDto>> Handle(
        CreateArticleCommand request,
        CancellationToken cancellationToken)
    {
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

        var resolvedSummary = await ResolveSummaryAsync(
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

        long? actorId = currentUser is { IsAuthenticated: true, UserId: > 0 } ? currentUser.UserId : null;
        var entity = Article.Create(
            title: request.Title,
            content: request.Content,
            summary: resolvedSummary.Value,
            tags: request.Tags,
            categoryId: request.CategoryId,
            seriesId: request.SeriesId,
            author: request.Author,
            sourceLink: null,
            actorId: actorId,
            utcNow: timeProvider.GetUtcNow());

        dbContext.Articles.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Result.Success(ToDto(entity, categoryName, seriesName));
    }

    internal static async Task<Result<string>> ResolveSummaryAsync(
        string? summary,
        string title,
        string content,
        AISettings aiSettings,
        ILogger logger,
        CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(summary))
        {
            return Result.Success(summary.Trim());
        }

        if (!aiSettings.IsConfigured)
        {
            return Result<string>.Validation(
                BlogErrorCodes.AiNotConfigured,
                "Summary is required when LLM summarization is not configured.");
        }

        var generated = await ArticleGenerationService.GenerateSummaryAsync(
            aiSettings,
            title,
            content,
            logger,
            cancellationToken);

        return string.IsNullOrWhiteSpace(generated)
            ? Result<string>.Failure(
                BlogErrorCodes.AiSummaryFailed,
                "Failed to generate summary via LLM. Please enter one manually.")
            : Result.Success(generated);
    }

    internal static AdminArticleDto ToDto(Article entity, string categoryName, string? seriesName) => new()
    {
        Id = entity.Id,
        PublicId = entity.PublicId,
        Title = entity.Title,
        Content = entity.Content,
        Summary = entity.Summary,
        ReadingTime = entity.ReadingTime,
        Tags = entity.Tags,
        CategoryId = entity.CategoryId,
        CategoryName = categoryName,
        SeriesId = entity.SeriesId,
        SeriesName = seriesName,
        Author = entity.Author,
        Views = entity.Views,
        SourceLink = entity.SourceLink,
        Version = entity.Version,
        CreatedAt = entity.CreatedAt,
        UpdatedAt = entity.UpdatedAt,
    };
}
