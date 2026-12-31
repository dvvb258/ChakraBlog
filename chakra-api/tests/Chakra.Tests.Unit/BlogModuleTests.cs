using Chakra.Modules.Blog.Application.Articles.Admin;
using Chakra.Modules.Blog.Application.Categories;
using Chakra.Modules.Blog.Application.Series;
using Chakra.Modules.Blog.Domain.Entities;
using Chakra.Modules.Blog.Infrastructure.Ai;
using FluentAssertions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Chakra.Tests.Unit;

public class BlogModuleTests
{
    private static readonly DateTimeOffset FixedUtcNow = new(2026, 12, 31, 2, 0, 0, TimeSpan.Zero);

    private static IOptions<AISettings> UnconfiguredAi() => Options.Create(new AISettings());

    private static IOptions<AISettings> ConfiguredAi() => Options.Create(new AISettings
    {
        Endpoint = "https://api.example.com/v1",
        ModelName = "gpt-4o-mini",
        Key = "sk-test-key",
    });

    [Fact]
    public void Article_Create_ShouldStampActor_KeepExplicitSummary_AndComputeReadingTime()
    {
        var longContent = new string('a', 701);

        var article = Article.Create(
            title: "  Hello World  ",
            content: longContent,
            summary: "  Concise human summary  ",
            tags: ["dotnet", "DotNet", " efcore ", "postgres", "extra-ignored"],
            categoryId: 10,
            seriesId: 20,
            author: "  Admin  ",
            sourceLink: "https://example.com/post-1",
            actorId: 42,
            utcNow: FixedUtcNow);

        article.Title.Should().Be("Hello World");
        article.Author.Should().Be("Admin");
        article.Summary.Should().Be("Concise human summary");
        article.ReadingTime.Should().Be(3);
        article.Tags.Should().Equal("dotnet", "efcore", "postgres");
        article.CreatedBy.Should().Be(42);
        article.UpdatedBy.Should().Be(42);
        article.CreatedAt.Should().Be(FixedUtcNow);
        article.Version.Should().Be(1);
        article.PublicId.Should().NotBe(Guid.Empty);
        article.SourceLink.Should().Be("https://example.com/post-1");
    }

    [Fact]
    public void Article_Update_ShouldPreservePublicIdViewsAndSourceLink()
    {
        var article = Article.Create(
            title: "Initial",
            content: "short body",
            summary: "Initial summary",
            tags: ["one"],
            categoryId: 1,
            seriesId: 2,
            author: "AI",
            sourceLink: "https://example.com/original",
            actorId: null,
            utcNow: FixedUtcNow);
        var originalPublicId = article.PublicId;
        var originalViews = article.Views;

        article.Update(
            title: "  Updated Title  ",
            content: new string('x', 400),
            summary: "  Custom summary  ",
            tags: [new string('t', 50)],
            categoryId: 3,
            seriesId: null,
            author: null);

        article.PublicId.Should().Be(originalPublicId);
        article.Views.Should().Be(originalViews);
        article.SourceLink.Should().Be("https://example.com/original");
        article.Title.Should().Be("Updated Title");
        article.Summary.Should().Be("Custom summary");
        article.ReadingTime.Should().Be(2);
        article.Tags.Should().ContainSingle().Which.Should().HaveLength(Article.MaxTagLength);
        article.CategoryId.Should().Be(3);
        article.SeriesId.Should().BeNull();
        article.Author.Should().BeEmpty();
    }

    [Fact]
    public void ArticleValidators_ShouldRequireSummaryOnlyWhenLlmIsNotConfigured()
    {
        var unconfiguredValidator = new CreateArticleCommandValidator(UnconfiguredAi());
        unconfiguredValidator.Validate(new CreateArticleCommand(
            "Title", "Body", "", ["ok"], 1, null, null)).IsValid.Should().BeFalse();
        unconfiguredValidator.Validate(new CreateArticleCommand(
            "Title", "Body", "Human summary", ["ok"], 1, null, null)).IsValid.Should().BeTrue();

        var configuredValidator = new CreateArticleCommandValidator(ConfiguredAi());
        configuredValidator.Validate(new CreateArticleCommand(
            "Title", "Body", "", ["ok"], 1, null, null)).IsValid.Should().BeTrue();
        configuredValidator.Validate(new CreateArticleCommand(
            "Title", "Body", new string('s', 501), ["ok"], 1, null, null)).IsValid.Should().BeFalse();
    }

    [Fact]
    public void ArticleValidators_ShouldRejectExcessTags_AndTooLongTags()
    {
        var validator = new CreateArticleCommandValidator(UnconfiguredAi());

        validator.Validate(new CreateArticleCommand(
            "Title", "Body", "Summary", ["a", "b", "c", "d"], 1, null, null)).IsValid.Should().BeFalse();
        validator.Validate(new CreateArticleCommand(
            "Title", "Body", "Summary", [new string('t', 41)], 1, null, null)).IsValid.Should().BeFalse();
    }

    [Fact]
    public void CategoryValidators_AndEntity_ShouldTrimAndValidateName()
    {
        var entity = Category.Create("  Backend  ", 5, FixedUtcNow, 7);
        entity.Name.Should().Be("Backend");
        entity.Sort.Should().Be(5);
        entity.CreatedBy.Should().Be(7);

        entity.Update("  Cloud  ", 9);
        entity.Name.Should().Be("Cloud");
        entity.Sort.Should().Be(9);

        var validator = new CreateCategoryCommandValidator();
        validator.Validate(new CreateCategoryCommand("", 0)).IsValid.Should().BeFalse();
        validator.Validate(new CreateCategoryCommand(new string('c', 51), 0)).IsValid.Should().BeFalse();
        validator.Validate(new CreateCategoryCommand("Valid", 1)).IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData("", true)]
    [InlineData("/images/series.png", true)]
    [InlineData("https://cdn.example.com/cover.jpg", true)]
    [InlineData("javascript:alert(1)", false)]
    [InlineData("//evil.example.com/cover.jpg", false)]
    [InlineData("\\windows\\path.png", false)]
    public void SeriesValidator_ShouldValidateCoverUrlWithUrlSafety(string coverUrl, bool expectedValid)
    {
        var validator = new CreateSeriesCommandValidator();
        var result = validator.Validate(new CreateSeriesCommand("Series", "Desc", coverUrl, "#0f4c5c", "Author"));
        result.IsValid.Should().Be(expectedValid);
    }

    [Theory]
    [InlineData("", true)]
    [InlineData("#fff", true)]
    [InlineData("#512BD4", true)]
    [InlineData("red", false)]
    [InlineData("#12345", false)]
    public void SeriesValidator_ShouldValidateHexTheme(string theme, bool expectedValid)
    {
        var validator = new UpdateSeriesCommandValidator();
        var result = validator.Validate(new UpdateSeriesCommand(1, "Series", null, null, theme, null, 1));
        result.IsValid.Should().Be(expectedValid);
    }

    [Fact]
    public void ArticleGenerationService_ParseMetadataJson_ShouldHandleJsonWithoutCoverColor()
    {
        const string fenced = """
            ```json
            {
              "title": "深入了解 .NET 10",
              "tags": ["dotnet", "efcore"],
              "summary": "一篇简介",
              "categoryId": 2,
              "seriesId": null
            }
            ```
            """;

        var meta = ArticleGenerationService.ParseMetadataJson(fenced);
        meta.Should().NotBeNull();
        meta!.Title.Should().Be("深入了解 .NET 10");
        meta.Tags.Should().Equal("dotnet", "efcore");
        meta.Summary.Should().Be("一篇简介");
        meta.CategoryId.Should().Be(2);
        meta.SeriesId.Should().BeNull();

        ArticleGenerationService.ParseMetadataJson("   ").Should().BeNull();
    }
}
