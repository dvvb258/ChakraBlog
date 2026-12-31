using System.Text.RegularExpressions;
using Chakra.BuildingBlocks.Core.Abstractions;
using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Common;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using FluentValidation;
using SeriesEntity = Chakra.Modules.Blog.Domain.Entities.Series;

namespace Chakra.Modules.Blog.Application.Series;

/// <summary>
/// Creates a new blog series.
/// </summary>
public sealed record CreateSeriesCommand(
    string Name,
    string? Description = null,
    string? CoverUrl = null,
    string? Theme = null,
    string? Author = null) : ICommand<Result<AdminSeriesDto>>;

/// <summary>
/// Validator for <see cref="CreateSeriesCommand"/>.
/// </summary>
public sealed partial class CreateSeriesCommandValidator : AbstractValidator<CreateSeriesCommand>
{
    [GeneratedRegex("^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")]
    private static partial Regex HexColorRegex();

    /// <summary>Initializes a new instance of the <see cref="CreateSeriesCommandValidator"/> class.</summary>
    public CreateSeriesCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(500);
        RuleFor(x => x.Author).MaximumLength(100);
        RuleFor(x => x.CoverUrl)
            .MaximumLength(500)
            .Must(BeEmptyOrSafeUrl)
            .WithMessage("Cover URL must be empty, a safe relative path starting with '/', or an HTTP(S) URL.");
        RuleFor(x => x.Theme)
            .MaximumLength(50)
            .Must(BeEmptyOrHexColor)
            .WithMessage("Theme color must be empty or a valid hex color (#RGB or #RRGGBB).");
    }

    internal static bool BeEmptyOrSafeUrl(string? url)
        => string.IsNullOrWhiteSpace(url) || UrlSafety.IsSafeHttpOrRelativePath(url);

    internal static bool BeEmptyOrHexColor(string? color)
        => string.IsNullOrWhiteSpace(color) || HexColorRegex().IsMatch(color.Trim());
}

/// <summary>
/// Handles <see cref="CreateSeriesCommand"/>.
/// </summary>
public sealed class CreateSeriesHandler(
    BlogDbContext dbContext,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
    : ICommandHandler<CreateSeriesCommand, Result<AdminSeriesDto>>
{
    /// <inheritdoc />
    public async Task<Result<AdminSeriesDto>> Handle(
        CreateSeriesCommand request,
        CancellationToken cancellationToken)
    {
        long? actorId = currentUser is { IsAuthenticated: true, UserId: > 0 } ? currentUser.UserId : null;
        var entity = SeriesEntity.Create(
            request.Name,
            request.Description,
            request.CoverUrl,
            request.Theme,
            request.Author,
            timeProvider.GetUtcNow(),
            actorId);

        dbContext.Series.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return Result.Success(new AdminSeriesDto
        {
            Id = entity.Id,
            PublicId = entity.PublicId,
            Name = entity.Name,
            Description = entity.Description,
            CoverUrl = entity.CoverUrl,
            Theme = entity.Theme,
            Author = entity.Author,
            ArticleCount = 0,
            Version = entity.Version,
            UpdatedAt = entity.UpdatedAt,
        });
    }
}
