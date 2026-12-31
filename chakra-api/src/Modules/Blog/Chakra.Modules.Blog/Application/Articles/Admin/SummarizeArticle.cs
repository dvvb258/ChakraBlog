using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Infrastructure.Ai;
using FluentValidation;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Chakra.Modules.Blog.Application.Articles.Admin;

/// <summary>AI capability status exposed to the article editor.</summary>
public sealed record ArticleAiStatusDto(bool LlmConfigured);

/// <summary>Generated plain-text summary returned by the LLM endpoint.</summary>
public sealed record ArticleSummaryDto(string Summary);

/// <summary>Checks whether LLM summarization is configured for the admin editor.</summary>
public sealed record GetArticleAiStatusQuery : IQuery<Result<ArticleAiStatusDto>>;

/// <summary>Handles <see cref="GetArticleAiStatusQuery"/>.</summary>
public sealed class GetArticleAiStatusHandler(IOptions<AISettings> aiOptions)
    : IQueryHandler<GetArticleAiStatusQuery, Result<ArticleAiStatusDto>>
{
    /// <inheritdoc />
    public Task<Result<ArticleAiStatusDto>> Handle(
        GetArticleAiStatusQuery request,
        CancellationToken cancellationToken)
        => Task.FromResult(Result.Success(new ArticleAiStatusDto(aiOptions.Value.IsConfigured)));
}

/// <summary>Generates a plain-text article summary using the configured LLM endpoint.</summary>
public sealed record SummarizeArticleCommand(string? Title, string Content) : ICommand<Result<ArticleSummaryDto>>;

/// <summary>Validator for <see cref="SummarizeArticleCommand"/>.</summary>
public sealed class SummarizeArticleCommandValidator : AbstractValidator<SummarizeArticleCommand>
{
    /// <summary>Initializes a new instance of the <see cref="SummarizeArticleCommandValidator"/> class.</summary>
    public SummarizeArticleCommandValidator()
    {
        RuleFor(x => x.Title).MaximumLength(200);
        RuleFor(x => x.Content).NotEmpty();
    }
}

/// <summary>Handles <see cref="SummarizeArticleCommand"/>.</summary>
public sealed class SummarizeArticleHandler(
    IOptions<AISettings> aiOptions,
    ILogger<SummarizeArticleHandler> logger)
    : ICommandHandler<SummarizeArticleCommand, Result<ArticleSummaryDto>>
{
    /// <inheritdoc />
    public async Task<Result<ArticleSummaryDto>> Handle(
        SummarizeArticleCommand request,
        CancellationToken cancellationToken)
    {
        var settings = aiOptions.Value;
        if (!settings.IsConfigured)
        {
            return Result<ArticleSummaryDto>.Failure(
                BlogErrorCodes.AiNotConfigured,
                "LLM is not configured. Please enter a summary manually.");
        }

        var summary = await ArticleGenerationService.GenerateSummaryAsync(
            settings,
            request.Title,
            request.Content,
            logger,
            cancellationToken);

        return string.IsNullOrWhiteSpace(summary)
            ? Result<ArticleSummaryDto>.Failure(
                BlogErrorCodes.AiSummaryFailed,
                "Failed to generate summary via LLM. Please try again or enter one manually.")
            : Result.Success(new ArticleSummaryDto(summary));
    }
}
