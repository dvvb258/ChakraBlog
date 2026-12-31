using Chakra.BuildingBlocks.Core.Application.CQRS;
using Chakra.BuildingBlocks.Core.Application.Results;
using Chakra.BuildingBlocks.Core.Exceptions;
using Chakra.Modules.Blog.Domain.Constants;
using Chakra.Modules.Blog.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Chakra.Modules.Blog.Application.Series;

/// <summary>
/// Updates an existing blog series with optimistic concurrency checking.
/// </summary>
public sealed record UpdateSeriesCommand(
    long Id,
    string Name,
    string? Description,
    string? CoverUrl,
    string? Theme,
    string? Author,
    int ExpectedVersion) : ICommand<Result<AdminSeriesDto>>;

/// <summary>
/// Validator for <see cref="UpdateSeriesCommand"/>.
/// </summary>
public sealed class UpdateSeriesCommandValidator : AbstractValidator<UpdateSeriesCommand>
{
    /// <summary>Initializes a new instance of the <see cref="UpdateSeriesCommandValidator"/> class.</summary>
    public UpdateSeriesCommandValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.ExpectedVersion).GreaterThanOrEqualTo(1);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).MaximumLength(500);
        RuleFor(x => x.Author).MaximumLength(100);
        RuleFor(x => x.CoverUrl)
            .MaximumLength(500)
            .Must(CreateSeriesCommandValidator.BeEmptyOrSafeUrl)
            .WithMessage("Cover URL must be empty, a safe relative path starting with '/', or an HTTP(S) URL.");
        RuleFor(x => x.Theme)
            .MaximumLength(50)
            .Must(CreateSeriesCommandValidator.BeEmptyOrHexColor)
            .WithMessage("Theme color must be empty or a valid hex color (#RGB or #RRGGBB).");
    }
}

/// <summary>
/// Handles <see cref="UpdateSeriesCommand"/>.
/// </summary>
public sealed class UpdateSeriesHandler(BlogDbContext dbContext)
    : ICommandHandler<UpdateSeriesCommand, Result<AdminSeriesDto>>
{
    /// <inheritdoc />
    public async Task<Result<AdminSeriesDto>> Handle(
        UpdateSeriesCommand request,
        CancellationToken cancellationToken)
    {
        var entity = await dbContext.Series
            .FirstOrDefaultAsync(s => s.Id == request.Id, cancellationToken);

        if (entity is null)
        {
            return Result<AdminSeriesDto>.NotFound(BlogErrorCodes.SeriesNotFound, "Series not found.");
        }

        if (entity.Version != request.ExpectedVersion)
        {
            throw new ConcurrencyException($"Series '{entity.Id}' was modified by another request.");
        }

        dbContext.Entry(entity).Property(e => e.Version).OriginalValue = request.ExpectedVersion;
        entity.Update(request.Name, request.Description, request.CoverUrl, request.Theme, request.Author);
        await dbContext.SaveChangesAsync(cancellationToken);

        var articleCount = await dbContext.Articles
            .AsNoTracking()
            .LongCountAsync(a => a.SeriesId == entity.Id, cancellationToken);

        return Result.Success(new AdminSeriesDto
        {
            Id = entity.Id,
            PublicId = entity.PublicId,
            Name = entity.Name,
            Description = entity.Description,
            CoverUrl = entity.CoverUrl,
            Theme = entity.Theme,
            Author = entity.Author,
            ArticleCount = articleCount,
            Version = entity.Version,
            UpdatedAt = entity.UpdatedAt,
        });
    }
}
